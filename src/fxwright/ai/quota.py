"""How much of each AI is left. Asking never uses a model, so it costs nothing.

Only some providers tell. For the others the answer is None, and the screen says so.
"""

from __future__ import annotations

import urllib.error
from datetime import datetime
from typing import Any

from fxwright.ai import claude_code_model, codex_model
from fxwright.ai.access import Keys
from fxwright.ai.model import Problem, Quota, Window, until_back
from fxwright.ai.providers import name_of
from fxwright.config import AIConnection
from fxwright.data.web import fetch_json

_WAIT = 15.0


def quota_of(one: AIConnection, keys: Keys) -> Quota | None:
    key = keys.key(one.provider, one.account)
    if one.provider == "codex":
        return codex_model.quota(keys.codex_home(one.account))
    if one.provider == "claude" and not key:
        return claude_code_model.quota(one.model)
    if one.provider == "openrouter":
        return _openrouter(key)
    if one.provider == "deepseek":
        return _deepseek(key)
    if one.provider == "custom":
        return _own_server(one.url, key)
    return None


def _ask(name: str, url: str, key: str) -> dict[str, Any]:
    try:
        found = fetch_json(url, key, _WAIT)
    except (OSError, ValueError) as exc:
        raise Problem(f"{name} did not answer ({type(exc).__name__}).") from exc
    if not isinstance(found, dict):
        raise Problem(f"{name} did not answer.")
    return found


def _openrouter(key: str) -> Quota:
    """The limit of the key, and the balance of the account where this key may see it."""
    name, url = "OpenRouter", "https://openrouter.ai/api/v1"
    limit = (_ask(name, f"{url}/key", key).get("data") or {}).get("limit_remaining")
    found = [float(limit)] if limit is not None else []
    try:
        account = _ask(name, f"{url}/credits", key)["data"]
        found.append(float(account["total_credits"]) - float(account["total_usage"]))
    except (Problem, KeyError, TypeError, ValueError):
        pass  # some keys may not ask for it
    left = min(found) if found else None
    return Quota(left=left, currency="USD", is_used_up=left is not None and left <= 0)


_LENGTHS = {"5h": 300, "daily": 1440, "7d": 10080, "weekly": 10080, "monthly": 43200}


def _own_server(url: str, key: str) -> Quota | None:
    """Servers that share accounts, such as codex-lb, tell it at /usage. Most others know nothing of
    the kind, and that is no trouble."""
    try:
        told = fetch_json(f"{url.rstrip('/')}/usage", key, _WAIT)
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            raise Problem(f"{name_of('custom', url)} refused the key.", "access") from exc
        return None
    except (OSError, ValueError):
        return None
    windows: dict[int, Window] = {}
    try:
        for row in [*told.get("limits", []), *told.get("upstream_limits", [])]:
            minutes, most = _LENGTHS.get(row["limit_window"], 0), float(row["max_value"])
            if not minutes or most <= 0 or row.get("model_filter"):
                continue
            used = round(100 * float(row["current_value"]) / most, 1)
            resets = datetime.fromisoformat(row["reset_at"]).timestamp()
            # The limit of the key and the one of the accounts: the tighter one counts.
            if minutes not in windows or used > windows[minutes].used:
                windows[minutes] = Window(minutes, used, resets)
    except (AttributeError, KeyError, TypeError, ValueError):
        return None
    if not windows:
        return None
    found = tuple(windows[minutes] for minutes in sorted(windows))
    is_used_up = any(window.used >= 100 for window in found)
    return Quota(windows=found, is_used_up=is_used_up, back=until_back(found))


def _deepseek(key: str) -> Quota:
    told = _ask("DeepSeek", "https://api.deepseek.com/user/balance", key)
    rows = told.get("balance_infos") or [{}]
    first = max(rows, key=lambda row: float(row.get("total_balance") or 0))
    return Quota(
        left=float(first.get("total_balance") or 0),
        currency=str(first.get("currency", "")),
        is_used_up=told.get("is_available") is False,
    )
