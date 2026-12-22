"""Small files that the bot and the interface share.

A file is written beside the old one and swapped in, so a crash never leaves half a file. Windows
refuses that swap while anybody has the file open, and refuses to open it during the swap. Both
last milliseconds, so waiting is right. Giving up would lose a setting, and a reader that takes
"refused" for "empty" would save that emptiness.
"""

from __future__ import annotations

import os
import time
from collections.abc import Callable
from pathlib import Path
from typing import TypeVar

T = TypeVar("T")
_PATIENCE = 2.0  # seconds; a file that stays locked longer is a real problem


def read(path: Path) -> str:
    return _patiently(lambda: path.read_text(encoding="utf-8"))


def write(path: Path, text: str, mode: int = 0o644) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_name(path.name + ".tmp")
    partial.unlink(missing_ok=True)
    with os.fdopen(os.open(partial, os.O_WRONLY | os.O_CREAT | os.O_EXCL, mode), "w") as file:
        file.reconfigure(encoding="utf-8", newline="\n")
        file.write(text)
    swap(partial, path)


def swap(partial: Path, path: Path) -> None:
    _patiently(lambda: partial.replace(path))


def _patiently(attempt: Callable[[], T]) -> T:
    deadline = time.monotonic() + _PATIENCE
    while True:
        try:
            return attempt()
        except PermissionError:
            if time.monotonic() > deadline:
                raise
            time.sleep(0.005)
