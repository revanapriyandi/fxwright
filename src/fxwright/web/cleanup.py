"""Delete what FXWright stored, part by part. Never touches the account at the broker."""

from __future__ import annotations

import os
import shutil
from collections.abc import Callable
from pathlib import Path
from typing import Any, NamedTuple

from fxwright.config import Config, read_env
from fxwright.domain import FatalError
from fxwright.store import Store
from fxwright.web.process import is_locked, open_store


class Part(NamedTuple):
    tables: tuple[str, ...] = ()
    keys: tuple[str, ...] = ()
    files: tuple[str, ...] = ()  # inside the data folder; a pattern is fine


PARTS = {
    "journal": Part(("orders", "decisions", "equity"), ("summary_day",)),
    "experience": Part(
        ("opinions",),
        ("lessons", "lessons_until"),
        ("agent.json", "summaries.json", "ai-health.json"),
    ),
    "models": Part(
        ("models",), ("learned", "tried", "learning", "growth", "outlook:*"), ("charts",)
    ),
    "prices": Part(files=("history.db*", "context.json", "calendar.json")),
    "playbook": Part(),
    "keys": Part(files=("accounts",)),
    "settings": Part(),
}
# A practice account lives in our own files, so deleting its journal starts it over.
_PRACTICE = Part((), ("process", "risk", "halt", "cash_flows"), ("practice.json",))
_REST = ("logs", "alerts.json", "fxwright.db*", "calendar", "ideas", "research.jsonl")


def stored(path: Path, config: Config) -> dict[str, dict[str, float]]:
    """How much there is of each part, for the screen."""
    folder, store = config.data_dir, open_store(config)
    try:
        counts: dict[str, dict[str, float]] = {
            "journal": {"trades": store.count("orders"), "decisions": store.count("decisions")},
            "experience": {
                "opinions": store.count("opinions"),
                "lessons": len(store.get("lessons", [])),
            },
            "models": {"models": store.count("models"), "rounds": len(store.get("growth", []))},
        }
    finally:
        store.close()
    size = sum(file.stat().st_size for file in folder.glob("history.db*"))
    return counts | {
        "prices": {"megabytes": round(size / 1e6, 1)},
        "playbook": {"files": len(list(config.playbook_dir.glob("*.md")))},
        "keys": {"keys": sum(bool(value) for value in read_env(path.parent / ".env").values())},
        "settings": {"markets": len(config.markets)},
    }


def erase(path: Path, config: Config, parts: list[str]) -> None:
    """`all` leaves nothing of ours behind, as after a fresh installation."""
    if not parts or not set(parts) <= {*PARTS, "all"}:
        raise FatalError("Choose what to delete.")
    if is_locked(config):
        raise FatalError("Stop the bot first.")
    everything = "all" in parts
    names = list(PARTS) if everything else parts
    store = open_store(config)
    try:
        has_open = bool(store.orders("sending", "unknown", "open"))
        is_practice = config.broker.type == "practice"
        if has_open and not is_practice and {"journal", "settings"} & set(names):
            raise FatalError("Close the open trades first. Nobody would watch them any more.")
        for name in names:
            _forget(store, config.data_dir, PARTS[name])
        if is_practice and "journal" in names:
            _forget(store, config.data_dir, _PRACTICE)
    finally:
        store.close()
    _delete_outside(path, config, names)
    if everything:
        _forget_files(config.data_dir, _REST)
        path.with_suffix(".yaml.bak").unlink(missing_ok=True)


def _forget(store: Store, folder: Path, part: Part) -> None:
    store.forget(part.tables, part.keys)
    _forget_files(folder, part.files)


def _delete_outside(path: Path, config: Config, names: list[str]) -> None:
    if "playbook" in names:
        _forget_files(config.playbook_dir, ("*.md",))
    if "keys" in names:
        env = path.parent / ".env"
        for name in read_env(env):
            os.environ.pop(name, None)
        _try(lambda: env.unlink(missing_ok=True))
    if "settings" in names and path.exists():
        _try(lambda: path.replace(path.with_suffix(".yaml.bak")))


def _forget_files(folder: Path, patterns: tuple[str, ...]) -> None:
    for pattern in patterns:
        for found in list(folder.glob(pattern)):
            _try(lambda found=found: _remove(found))  # type: ignore[misc]


def _remove(found: Path) -> None:
    if found.is_dir() and not found.is_symlink():
        shutil.rmtree(found)
    else:
        found.unlink()


def _try(work: Callable[[], Any]) -> None:
    try:
        work()
    except OSError as exc:
        raise FatalError(f"{exc.filename or 'A file'} is still in use. Try again shortly.") from exc
