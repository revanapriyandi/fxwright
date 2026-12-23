"""What every connected AI has left, for the screen. No model is asked for it."""

from __future__ import annotations

import threading
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from fxwright.ai import PROVIDERS, Keys, Quota, health_of, quota_of
from fxwright.ai.providers import name_of
from fxwright.config import AIConnection, Config
from fxwright.domain import FatalError

_FRESH = 120.0  # seconds; most answers start a program
_Known = tuple[float, Quota | None, str]


class Budgets:
    def __init__(self, config: Callable[[], Config], secret: Callable[[str], str | None]) -> None:
        self._config, self._secret = config, secret
        self._guard = threading.Lock()
        self._kept: dict[str, _Known] = {}

    def forget(self) -> None:
        self._kept.clear()

    def all(self) -> dict[str, Any]:
        """The connections in the order of trust, the one that answers now, and unused accounts."""
        config = self._config()
        keys, ways = Keys(self._secret, config.data_dir), config.ai.connections
        with self._guard, ThreadPoolExecutor(max_workers=max(len(ways), 1)) as pool:
            known = list(pool.map(lambda one: self._ask(one, keys), ways))
        health = health_of(config)
        for one, (_, quota, _) in zip(ways, known, strict=True):
            is_over = quota is not None and not quota.is_used_up
            if is_over and health.all().get(one.id, {}).get("kind") == "limit":
                health.forgive(one.id)  # refilled earlier than it said
        report = health.report()
        rows = [
            _row(one, quota, problem, report.get(one.id, {}))
            for one, (_, quota, problem) in zip(ways, known, strict=True)
        ]
        able = [row for row in rows if row["enabled"] and not row["resting"]]
        able.sort(key=lambda row: row["light"])
        used = {one.provider for one in ways}
        spare = [id for id in PROVIDERS if id not in used and keys.accounts(id)]
        return {"connections": rows, "answers": able[0]["id"] if able else "", "spare": spare}

    def _ask(self, one: AIConnection, keys: Keys) -> _Known:
        kept = self._kept.get(one.id)
        if kept and time.monotonic() - kept[0] < _FRESH:
            return kept
        quota, problem = None, ""
        try:
            quota = quota_of(one, keys)
        except FatalError as exc:
            problem = str(exc)
        except Exception as exc:  # a provider changed its answer; the page has to go on
            problem = f"{PROVIDERS[one.provider].name} did not answer ({type(exc).__name__})."
        self._kept[one.id] = (time.monotonic(), quota, problem)
        return self._kept[one.id]


def _row(
    one: AIConnection, quota: Quota | None, problem: str, health: dict[str, Any]
) -> dict[str, Any]:
    provider = PROVIDERS[one.provider]
    shown = quota._asdict() if quota else None
    if shown and quota:
        shown["windows"] = [window._asdict() for window in quota.windows]
    return {
        **one.model_dump(include={"provider", "account", "model", "light", "enabled"}),
        "id": one.id,
        "name": name_of(one.provider, one.url),
        "console": provider.console,
        "quota": shown,
        "tells": quota is not None or bool(problem),
        "problem": problem,
        "resting": bool(health.get("resting")),
        "until": health.get("until", 0),
        "kind": health.get("kind", ""),
        "answers": health.get("answers", 0),
        "seconds": health.get("seconds"),
    }
