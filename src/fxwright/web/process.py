"""Child processes of the interface: the same `fxwright` commands a person would type."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

from fxwright.config import Config
from fxwright.domain import FatalError
from fxwright.service import SingleInstance
from fxwright.store import Store

# No console window, and Ctrl+C in the interface does not reach the bot.
HIDDEN = getattr(subprocess, "CREATE_NO_WINDOW", 0) | getattr(
    subprocess, "CREATE_NEW_PROCESS_GROUP", 0
)


def command(config_path: Path, *arguments: str) -> list[str]:
    return [sys.executable, "-m", "fxwright", "--config", str(config_path), *arguments]


def open_store(config: Config) -> Store:
    return Store(config.data_dir / "fxwright.db")


def is_locked(config: Config) -> bool:
    """Whether some process, usually the bot, is using this data folder."""
    path = config.data_dir / "fxwright.lock"
    if not path.exists():
        return False
    try:
        SingleInstance(path, attempts=1).release()
    except FatalError:
        return True
    return False
