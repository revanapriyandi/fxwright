"""What the bot does between "start" and its first watchful minute, as steps anybody can follow."""

from __future__ import annotations

import time
from collections.abc import Callable
from typing import Any

from fxwright.store import Store

_KEY = "startup"


class Progress:
    """Kept in the database, because the interface that shows it is another process.

    One step is open at a time: the next one closes it. After `finish` nothing is recorded, so the
    daily learning does not look like a new start.
    """

    def __init__(self, store: Store, clock: Callable[[], float] = time.time) -> None:
        self._store, self._clock = store, clock
        self._steps: list[dict[str, Any]] = []
        self._is_done = False

    def step(self, name: str, **facts: Any) -> None:
        """Begin a step. The bot goes round and round, so one that was begun is not repeated."""
        if self._steps and "problem" in self._steps[-1]:
            self._steps = []  # a new attempt from the beginning
        if self._is_done or any(step["name"] == name for step in self._steps):
            return
        self._close()
        self._steps.append({"name": name, "started": self._clock(), "ended": None, "facts": facts})
        self._save()

    def result(self, **facts: Any) -> None:
        """What the open step found, which ends it."""
        if not self._is_done and self._steps:
            self._steps[-1]["facts"] |= facts
            self._close()
            self._save()

    def trouble(self, text: str) -> None:
        """The start begins again, so only the step that failed stays in sight."""
        if not self._is_done and self._steps:
            self._steps = [{**self._steps[-1], "problem": text}]
            self._save()

    def finish(self) -> None:
        if not self._is_done:
            self._close()
            self._is_done = True
            self._save()

    def _close(self) -> None:
        if self._steps and self._steps[-1]["ended"] is None:
            self._steps[-1]["ended"] = self._clock()

    def _save(self) -> None:
        self._store.set(_KEY, {"done": self._is_done, "steps": self._steps})
