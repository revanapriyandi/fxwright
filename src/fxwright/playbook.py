"""The owner's own rules for the AI, as Markdown files that anybody can read and edit."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from fxwright.domain import FatalError
from fxwright.files import write

MOST_FILES, LONGEST, MOST_TOLD = 20, 8000, 24_000
_NAME = re.compile(r"\w[\w -]{0,58}\w|\w")
_RESERVED = re.compile(r"(?i)con|prn|aux|nul|com\d|lpt\d")  # names Windows keeps for itself

_HEAD = """

The owner wrote the following rules. Follow them in every decision. They can make you more \
careful, but they never lift a limit, a safety rule or the need for a stop loss.
"""


class Playbook:
    def __init__(self, folder: Path) -> None:
        self._folder = folder

    def files(self) -> list[dict[str, Any]]:
        found = sorted(self._folder.glob("*.md"), key=lambda path: path.name.lower())
        return [
            {
                "name": path.stem,
                "text": path.read_text(encoding="utf-8", errors="replace"),
                "time": path.stat().st_mtime,
            }
            for path in found
        ]

    def _path(self, name: str) -> Path:
        if not _NAME.fullmatch(name) or _RESERVED.fullmatch(name):
            raise FatalError("Use letters, digits, spaces and hyphens for the name.")
        return self._folder / f"{name}.md"

    def write(self, name: str, text: str) -> None:
        path = self._path(name.strip())
        if len(text) > LONGEST:
            raise FatalError(f"Keep it under {LONGEST} characters, so that the AI reads all of it.")
        if not path.exists() and len(self.files()) >= MOST_FILES:
            raise FatalError(f"{MOST_FILES} files are the most. Combine some of them.")
        write(path, text.strip() + "\n")

    def remove(self, name: str) -> None:
        self._path(name).unlink(missing_ok=True)

    def told(self) -> str:
        """All rules as an addition to what the AI is told about its job, or nothing."""
        parts = [f"## {one['name']}\n{one['text'].strip()}" for one in self.files()]
        return _HEAD + "\n\n".join(parts)[:MOST_TOLD] if parts else ""
