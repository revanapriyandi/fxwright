"""Turns the connections in the settings into models that answer."""

from __future__ import annotations

import re
import socket
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from fxwright import claude
from fxwright.ai import claude_code_model, codex_model
from fxwright.ai.claude_code_model import ClaudeCodeModel
from fxwright.ai.claude_model import ClaudeModel
from fxwright.ai.codex_model import CodexModel
from fxwright.ai.model import Model, Problem, Task
from fxwright.ai.open_model import OpenModel, list_models
from fxwright.ai.providers import PROVIDERS, name_of
from fxwright.ai.router import Candidate, Health, Router
from fxwright.config import AIConfig, AIConnection, Config
from fxwright.domain import FatalError

Secret = Callable[[str], str | None]
_FRESH = 600.0
MOST_ACCOUNTS = 9
_THINKS = re.compile(r"gpt-([5-9]|\d\d)|o\d")


class Keys:
    """Several accounts of one provider keep their keys and sign-ins apart."""

    def __init__(self, secret: Secret, data_dir: Path) -> None:
        self._secret, self._data_dir = secret, data_dir

    @staticmethod
    def name(provider: str, account: int) -> str:
        """OPENAI_API_KEY for the first account, OPENAI_API_KEY_2 for the second."""
        key = PROVIDERS[provider].key
        return key if account == 1 or not key else f"{key}_{account}"

    def key(self, provider: str, account: int) -> str:
        name = self.name(provider, account)
        return (self._secret(name) if name else None) or ""

    def codex_home(self, account: int) -> Path | None:
        """None for the account the owner uses in Codex anyway."""
        return None if account == 1 else self._data_dir / "accounts" / f"codex-{account}"

    def is_ready(self, provider: str, account: int = 1, url: str = "") -> bool:
        if provider == "codex":
            return codex_model.is_signed_in(self.codex_home(account))
        if provider == "custom":
            return bool(url)  # a server of one's own may need no key
        if provider == "ollama":
            return _is_running(PROVIDERS[provider].url)
        if provider == "claude" and account == 1:
            return bool(self.key(provider, account)) or claude_code_model.is_signed_in()
        return bool(self.key(provider, account))

    def accounts(self, provider: str) -> list[int]:
        """The accounts that can answer now."""
        most = MOST_ACCOUNTS if PROVIDERS[provider].key or provider == "codex" else 1
        return [n for n in range(1, most + 1) if self.is_ready(provider, n)]

    def connect(self, one: AIConnection, timeout: float = 180) -> Model:
        provider = PROVIDERS[one.provider]
        if not self.is_ready(one.provider, one.account, one.url):
            raise Problem(f"Connect {provider.name} first, in the settings under AI.", "access")
        if not one.model:
            raise Problem("Choose a model first, in the settings under AI.", "request")
        key = self.key(one.provider, one.account)
        if one.provider == "claude":
            if not key:
                return ClaudeCodeModel(one.id, one.model, timeout)
            return ClaudeModel(one.id, one.model, claude.client(key, timeout))
        if one.provider == "codex":
            return CodexModel(one.id, one.model, timeout, self.codex_home(one.account))
        name, url = name_of(one.provider, one.url), provider.url or one.url
        # The decisions do not get better with long thinking, only later and dearer. Codex is asked
        # in the same way.
        is_brief = one.provider == "custom" and _THINKS.match(one.model)
        extra = {"reasoning_effort": "low"} if is_brief else {}
        return OpenModel(one.id, name, url, key, one.model, timeout, extra=extra)


def health_of(config: Config) -> Health:
    return Health(config.data_dir / "ai-health.json")


def called(config: Config, id: str) -> str:
    """A connection in words, such as Codex gpt-6."""
    one = next((way for way in config.ai.connections if way.id == id), None)
    return f"{name_of(one.provider, one.url)} {one.model}" if one else id


def preferring(config: Config, id: str) -> Config:
    """The same settings with one connection first. The others stay behind it as a reserve."""
    ways = config.ai.connections
    if id not in [one.id for one in ways]:
        return config
    first = [one.model_copy(update={"light": False}) for one in ways if one.id == id]
    ordered = [*first, *(one for one in ways if one.id != id)]
    return config.model_copy(update={"ai": AIConfig(connections=ordered)})


def route(config: Config, secret: Secret, task: Task, timeout: float = 180) -> Router:
    """One model made of every connection that is switched on, for this kind of work."""
    keys = Keys(secret, config.data_dir)
    candidates = [
        Candidate(
            one.id,
            PROVIDERS[one.provider].name,
            one.light,
            lambda left, one=one: keys.connect(one, left),  # type: ignore[misc]
        )
        for one in config.ai.connections
        if one.enabled
    ]
    return Router(candidates, health_of(config), task, timeout)


def is_ready(config: Config, secret: Secret) -> bool:
    keys = Keys(secret, config.data_dir)
    return any(
        one.enabled and one.model and keys.is_ready(one.provider, one.account, one.url)
        for one in config.ai.connections
    )


def _is_running(url: str) -> bool:
    parts = urlsplit(url)
    try:
        socket.create_connection((parts.hostname or "", parts.port or 80), timeout=0.2).close()
    except OSError:
        return False
    return True


class Catalog:
    """The models of each provider, asked from the provider itself so that they are never stale."""

    def __init__(self) -> None:
        self._kept: dict[tuple[str, str], tuple[float, list[dict[str, Any]]]] = {}

    def search(self, one: AIConnection, keys: Keys, text: str) -> list[dict[str, Any]]:
        words = text.lower().split()
        rows = self._all(one, keys)
        return [r for r in rows if all(w in f"{r['id']} {r['name']}".lower() for w in words)]

    def _all(self, one: AIConnection, keys: Keys) -> list[dict[str, Any]]:
        provider, key = PROVIDERS[one.provider], keys.key(one.provider, one.account)
        address = provider.url or one.url or f"{one.provider}-{one.account}"
        kept = self._kept.get((address, key))
        if kept and time.monotonic() - kept[0] < _FRESH:
            return kept[1]
        if not keys.is_ready(one.provider, one.account, one.url):
            raise FatalError(f"Connect {provider.name} first, in the settings under AI.")
        if one.provider == "claude":
            rows = claude.models(key) if key else claude_code_model.models()
        elif one.provider == "codex":
            rows = codex_model.models(keys.codex_home(one.account), refresh=True)
        else:
            rows = list_models(name_of(one.provider, one.url), address, key)
        found = [row for raw in rows if (row := _describe(raw))]
        self._kept[(address, key)] = (time.monotonic(), found)
        return found


def _describe(raw: dict[str, Any]) -> dict[str, Any] | None:
    """Only models that can use tools, as far as the provider tells."""
    if "supported_parameters" in raw and "tools" not in (raw["supported_parameters"] or []):
        return None
    id = raw["id"].removeprefix("models/")
    prices = raw.get("pricing") or {}
    try:
        price = [float(prices[part]) * 1e6 for part in ("prompt", "completion")]
    except (KeyError, TypeError, ValueError):
        price = []
    # A price below zero stands for "depends on the model that is chosen".
    is_known = len(price) == 2 and min(price) >= 0
    return {"id": id, "name": raw.get("name") or id, "price": price if is_known else None}
