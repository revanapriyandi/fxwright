"""Access to Jev, a decision model by TypeSafe AI.

It cannot write. It reads a state and answers yes-or-no questions with a probability, in well
under a second and for a small fraction of a cent, which makes it fit for checks before every trade.
"""

from __future__ import annotations

import logging
import time
import urllib.error
from collections.abc import Callable, Mapping
from typing import Any, Literal, NamedTuple

from fxwright.data.web import post_json

log = logging.getLogger(__name__)
Route = Literal["typesafe", "vercel"]
_BUSY = frozenset({429, 502, 503, 529})
_FIRST_PAUSE = 0.25


class _Address(NamedTuple):
    url: str
    model: str  # pinned where the provider allows it, because thresholds depend on the version
    key: str


ROUTES: dict[Route, _Address] = {
    "typesafe": _Address("https://api.typesafe.ai/v1/systemone", "jev-1.16.0", "TYPESAFE_API_KEY"),
    "vercel": _Address(
        "https://ai-gateway.vercel.sh/typesafe/v1/systemone",
        "typesafe-ai/jev",
        "AI_GATEWAY_API_KEY",
    ),
}


class Jev:
    def __init__(
        self,
        route: Route,
        key: str,
        timeout: float,
        send: Callable[[str, Any, str, float], Any] = post_json,
    ) -> None:
        self._address, self._key, self._timeout, self._send = ROUTES[route], key, timeout, send

    def ask(self, state: Any, questions: Mapping[str, str]) -> dict[str, float] | None:
        """The probability of yes for each statement, or None when no answer came in time."""
        body = {
            "model": self._address.model,
            "state": state,
            "questions": {
                name: {"type": "noul", "instructions": text} for name, text in questions.items()
            },
        }
        end, pause = time.monotonic() + self._timeout, _FIRST_PAUSE
        while (left := end - time.monotonic()) > 0:
            try:
                answers = self._send(self._address.url, body, self._key, left)["answers"]
                return {name: _probability(answers[name]["noul"]) for name in questions}
            except urllib.error.HTTPError as exc:
                if exc.code not in _BUSY:
                    log.warning("Jev refused the request (HTTP %s)", exc.code)
                    return None
            except (OSError, ValueError, KeyError, TypeError) as exc:
                log.warning("Jev failed: %s", type(exc).__name__)
                return None
            time.sleep(min(pause, max(end - time.monotonic(), 0)))
            pause *= 2
        log.warning("Jev was too busy to answer in time")
        return None


def _probability(value: Any) -> float:
    found = float(value)
    if not 0 <= found <= 1:  # also refuses NaN
        raise ValueError("not a probability")
    return found


def connect(route: Route, timeout: float, secret: Callable[[str], str | None]) -> Jev | None:
    """None without a key."""
    key = secret(ROUTES[route].key)
    return Jev(route, key, timeout) if key else None


def check(route: Route, secret: Callable[[str], str | None]) -> tuple[bool, str]:
    """One real question, which costs far less than a cent."""
    jev = connect(route, 10, secret)
    if jev is None:
        return False, f"Jev: {ROUTES[route].key} is not set"
    started = time.monotonic()
    answer = jev.ask("The trade is a buy.", {"buy": "The trade in the state is a buy"})
    if answer is None:
        return False, "Jev: no answer, check the key and your connection"
    return True, f"Jev: answers in {(time.monotonic() - started) * 1000:.0f} ms"
