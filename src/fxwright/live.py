"""What the agents are doing at this moment, for the owner to watch.

The bot writes it into a small file and the interface reads it. Losing it would lose nothing: the
decisions themselves are in the journal.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from pathlib import Path
from typing import Any, Literal

from fxwright.files import read, write

log = logging.getLogger(__name__)
FILE = "live.json"  # inside the data folder
_MOST = 80  # messages

# How an agent feels about its answer. It moves the face of its robot, and nothing else.
Feeling = Literal[
    "calm", "curious", "confident", "doubtful", "worried", "surprised", "happy", "sad", "annoyed"
]


class Live:
    def __init__(self, folder: Path | None = None) -> None:
        self._path = folder / FILE if folder else None
        self._guard = threading.Lock()
        self._rounds: dict[str, dict[str, Any]] = {}
        self._feed: list[dict[str, Any]] = []
        self._duties: dict[str, str] = {}
        self._count = 0

    def duties(self, said: dict[str, str]) -> None:
        """What the agents keep an eye on between two rounds, by id."""
        with self._guard:
            if any(self._duties.get(id) != text for id, text in said.items()):
                self._duties |= said
                self._save()

    def tell(self, symbol: str, who: dict[str, str], text: str) -> None:
        """Somebody says something outside a round. `who` holds id, name and role."""
        with self._guard:
            self._count += 1
            line = {"n": self._count, "time": time.time(), "symbol": symbol, "state": "done"}
            self._feed.append({**line, **who, "text": text})
            del self._feed[:-_MOST]
            self._save()

    def begin(self, symbol: str, why: str, agents: list[dict[str, str]]) -> None:
        """A new round: the agents in the order they work, then the two parts made of code."""
        code = [
            {"id": "guard", "name": "Risk guard", "role": "guard"},
            {"id": "executor", "name": "Executor", "role": "execute"},
        ]
        steps = [{**one, "state": "waiting", "text": ""} for one in [*agents, *code]]
        with self._guard:
            self._rounds[symbol] = {
                "why": why,
                "started": time.time(),
                "ended": None,
                "result": "",
                "wake": [0, 0],
                "plan": None,
                "steps": steps,
            }
            self._save()

    def step(self, symbol: str, id: str, state: str, text: str = "", **shown: str) -> None:
        """`state` is working, done, failed or skipped.

        `shown` may hold the `vote`, what an agent would do, and its `feeling`.
        """
        with self._guard:
            round = self._rounds.get(symbol)
            step = next((one for one in (round or {}).get("steps", []) if one["id"] == id), None)
            if step is None:
                return
            now = time.time()
            if state == "working":
                step["started"] = now
            else:
                step["ended"] = now
            step |= {"state": state, "text": text[:600], "vote": "", "feeling": "", **shown}
            if text:
                self._count += 1
                said = {key: step[key] for key in ("id", "name", "role", "state", "text")}
                self._feed.append({"n": self._count, "time": now, "symbol": symbol, **said})
                del self._feed[:-_MOST]
            self._save()

    def end(
        self,
        symbol: str,
        result: str,
        wake: tuple[float, float] = (0, 0),
        plan: dict[str, Any] | None = None,
    ) -> None:
        """`wake` holds the prices below and above which the agents are asked again.

        `plan` is what they decided: action, price, stop, target and lots.
        """
        with self._guard:
            if round := self._rounds.get(symbol):
                round |= {"ended": time.time(), "result": result, "wake": list(wake), "plan": plan}
                for step in round["steps"]:
                    if step["state"] in ("waiting", "working"):
                        step["state"] = "skipped"
                self._save()

    def _save(self) -> None:
        if self._path is None:
            return
        try:
            told = {"rounds": self._rounds, "feed": self._feed, "duties": self._duties}
            write(self._path, json.dumps(told, ensure_ascii=False))
        except OSError as exc:  # nice to have, never a reason to stop
            log.debug("Could not write %s: %s", FILE, exc)


def watch(folder: Path) -> dict[str, Any]:
    try:
        return dict(json.loads(read(folder / FILE)))
    except (OSError, ValueError):
        return {"rounds": {}, "feed": [], "duties": {}}
