"""Signing in on a machine without a browser, such as a server.

The sign-in runs in a process of its own. It leaves a note with an address in the data folder, the
interface shows it to the owner, and what comes back travels the same way.
"""

from __future__ import annotations

import json
import os
import subprocess
import threading
import time
from pathlib import Path
from typing import Any

from fxwright.files import read, write

NO_BROWSER = "FXWRIGHT_NO_BROWSER"  # set in deploy/docker
SECONDS = 840.0  # a code is valid for a quarter of an hour


def is_needed() -> bool:
    return bool(os.environ.get(NO_BROWSER))


class Elsewhere:
    def __init__(self, folder: Path) -> None:
        self._note, self._answer = folder / "sign-in.json", folder / "sign-in-answer.json"

    # --- the side that signs in ---
    def show(self, url: str, code: str = "", wants_code: bool = False) -> None:
        """`code` is for typing in over there. With `wants_code`, that page gives one instead."""
        self._note.parent.mkdir(parents=True, exist_ok=True)
        self._answer.unlink(missing_ok=True)
        write(self._note, json.dumps({"url": url, "code": code, "wants_code": wants_code}))
        print(f"Open {url}" + (f" and enter the code {code}" if code else ""), flush=True)

    def wait(self, seconds: float = SECONDS) -> dict[str, str] | None:
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            if found := _load(self._answer):
                self._answer.unlink(missing_ok=True)
                return found
            if self.is_cancelled:
                break
            time.sleep(0.5)
        return None

    @property
    def is_cancelled(self) -> bool:
        """The interface took the note away, because the owner started again."""
        return not self._note.exists()

    def end(self, process: subprocess.Popen[bytes]) -> None:
        """Stop a program that waits for somebody who will not come any more."""

        def watch() -> None:
            end, was_shown = time.monotonic() + SECONDS, False
            while process.poll() is None:
                was_shown = was_shown or not self.is_cancelled
                if time.monotonic() > end or (was_shown and self.is_cancelled):
                    process.kill()
                time.sleep(0.5)

        threading.Thread(target=watch, daemon=True).start()

    def done(self) -> None:
        self._note.unlink(missing_ok=True)
        self._answer.unlink(missing_ok=True)

    # --- the side of the interface ---
    def note(self) -> dict[str, Any] | None:
        return _load(self._note)

    def cancel(self) -> None:
        self._note.unlink(missing_ok=True)

    def answer(self, given: dict[str, str]) -> None:
        write(self._answer, json.dumps(given))


def _load(path: Path) -> dict[str, Any] | None:
    try:
        return dict(json.loads(read(path)))
    except (OSError, ValueError):  # not there, or being written right now
        return None
