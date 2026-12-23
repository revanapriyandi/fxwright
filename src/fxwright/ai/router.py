"""Chooses which AI answers, and moves on to the next one when it cannot.

The owner lists the connections in the order of trust. Important work starts at the top. Light work,
such as summaries, starts with the connections marked for it, which keeps the limit of the best AI
free for decisions about trades. A connection that ran into its limit rests until it is over.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any, NamedTuple, TypeVar

from pydantic import BaseModel

from fxwright.ai.model import Model, Problem, Said, Task, Turn
from fxwright.domain import FatalError
from fxwright.files import read, write

log = logging.getLogger(__name__)
T = TypeVar("T", bound=BaseModel)
A = TypeVar("A")
_REST = {"limit": 3600.0, "access": 6 * 3600.0, "down": 120.0, "request": 600.0}
_LONGEST_REST = 7 * 86_400.0
_DAY = 86_400


class Candidate(NamedTuple):
    id: str
    name: str
    light: bool
    connect: Callable[[float], Model]  # with the seconds it may take


class Health:
    """How each connection is doing. A small file, because the bot and the interface share it."""

    def __init__(self, path: Path) -> None:
        self._path = path
        self._guard = threading.Lock()

    def all(self) -> dict[str, dict[str, Any]]:
        try:
            found = json.loads(read(self._path))
            return found if isinstance(found, dict) else {}
        except (OSError, ValueError):
            return {}

    def report(self) -> dict[str, dict[str, Any]]:
        """For the screen: the counts of today, and who rests right now."""
        now = time.time()
        return {
            id: {
                **row,
                "answers": row["answers"] if row.get("day") == int(now // _DAY) else 0,
                "resting": row.get("until", 0) > now,
            }
            for id, row in self.all().items()
        }

    def _change(self, id: str, edit: Callable[[dict[str, Any]], None]) -> None:
        with self._guard:
            rows = self.all()
            row = rows.setdefault(id, {})
            today = int(time.time() // _DAY)
            if row.get("day") != today:
                row.update(day=today, answers=0, failures=0)
            edit(row)
            write(self._path, json.dumps(rows))

    def rests(self, id: str) -> bool:
        return bool(self.all().get(id, {}).get("until", 0) > time.time())

    def answered(self, id: str, seconds: float) -> None:
        def edit(row: dict[str, Any]) -> None:
            known = row.get("seconds")
            row.update(answers=row["answers"] + 1, until=0, kind="", text="", last=time.time())
            row["seconds"] = seconds if known is None else 0.8 * known + 0.2 * seconds

        self._change(id, edit)

    def failed(self, id: str, problem: Problem) -> None:
        rest = min(problem.wait or _REST[problem.kind], _LONGEST_REST)

        def edit(row: dict[str, Any]) -> None:
            row.update(failures=row["failures"] + 1, until=time.time() + rest)
            row.update(kind=problem.kind, text=str(problem))

        self._change(id, edit)

    def forgive(self, id: str) -> None:
        """The owner changed something, so it deserves a new chance at once."""
        self._change(id, lambda row: row.update(until=0, kind="", text=""))


class Router:
    """Looks like one model, and is made of all of them."""

    def __init__(
        self, candidates: Sequence[Candidate], health: Health, task: Task, timeout: float = 180
    ) -> None:
        wants_light = task == "light"
        self._all = sorted(candidates, key=lambda one: one.light != wants_light)
        self._health, self._timeout = health, timeout
        self.first_choice = self._all[0].id if self._all else ""
        self.answered_by = ""

    @property
    def is_on_reserve(self) -> bool:
        """The first choice rests, so another one answers, or nobody."""
        return bool(self._all) and self._health.rests(self.first_choice)

    def _order(self) -> list[Candidate]:
        return [one for one in self._all if not self._health.rests(one.id)]

    def _ask(self, work: Callable[[Model], A]) -> A:
        if not self._all:
            raise FatalError("Connect an AI first, in the settings under AI.")
        end = time.monotonic() + self._timeout
        last: Problem | None = None
        for one in self._order():
            left = end - time.monotonic()
            if left <= 1:
                break
            started = time.monotonic()
            try:
                answer = work(one.connect(left))
            except FatalError as exc:  # anything but a Problem means something is not set up
                last = exc if isinstance(exc, Problem) else Problem(str(exc), "access")
                log.warning("%s cannot answer (%s): %s", one.name, last.kind, last)
                self._health.failed(one.id, last)
                continue
            self._health.answered(one.id, time.monotonic() - started)
            self.answered_by = one.id
            return answer
        if last and len(self._all) == 1:
            raise last
        raise Problem("No AI can answer right now. All of them are resting or out of reach.")

    def turn(self, system: str, tools: list[dict[str, Any]], history: list[Turn]) -> Said:
        return self._ask(lambda model: model.turn(system, tools, history))

    def fill(self, system: str, text: str, shape: type[T]) -> T | None:
        return self._ask(lambda model: model.fill(system, text, shape))

    def check(self) -> str:
        return self._ask(lambda model: model.check())
