"""What the AI keeps from one time to the next: its notes, and the language of the owner."""

from __future__ import annotations

import json
from pathlib import Path

from fxwright.files import read, write

_MOST = 4000
_LANGUAGES = {"en": "English", "id": "Indonesian"}


class Memory:
    def __init__(self, data_dir: Path) -> None:
        self._path = data_dir / "agent.json"

    def _all(self) -> dict[str, str]:
        try:
            found = json.loads(read(self._path))
            return {str(k): str(v) for k, v in found.items()}
        except (OSError, ValueError, AttributeError):
            return {}

    def get(self, name: str, default: str = "") -> str:
        return self._all().get(name, default)

    def set(self, name: str, text: str) -> None:
        kept = {**self._all(), name: text[:_MOST]}
        write(self._path, json.dumps(kept, ensure_ascii=False))

    def language(self) -> str:
        return _LANGUAGES.get(self.get("language", "en"), "English")
