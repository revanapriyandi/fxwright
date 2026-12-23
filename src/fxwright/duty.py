"""What the team does between two decisions. It never sits idle while the bot runs.

The prices, the risk and the broker are watched by code at every step, because that is free and
faster than any AI. The news is read by the researcher as soon as there is something new, and a
finding that matters calls the others to the table at once.
"""

from __future__ import annotations

import logging
import threading
import time
from collections.abc import Callable
from typing import TYPE_CHECKING

from fxwright.domain import Account
from fxwright.risk import RiskGuard, exposure, weekend_near

if TYPE_CHECKING:
    from fxwright.brain.mind import Mind
    from fxwright.brokers.base import Broker
    from fxwright.config import Config

log = logging.getLogger(__name__)
_READ_EVERY = 90  # seconds between two looks at the headlines
_TELL_EVERY = 4


class Duty:
    """Tells the owner what everybody keeps an eye on right now."""

    def __init__(self, config: Config, broker: Broker, guard: RiskGuard, mind: Mind) -> None:
        self._config, self._broker, self._guard, self._mind = config, broker, guard, mind
        self._told = 0.0

    def tell(
        self, account: Account, wake: dict[str, tuple[float, float]], looked: dict[str, float]
    ) -> None:
        if time.monotonic() - self._told < _TELL_EVERY:
            return
        self._told = time.monotonic()
        now, positions = self._broker.now(), self._broker.positions()
        risk = exposure([*positions, *self._broker.foreign()], self._broker.spec).risk
        share = risk / account.equity * 100 if account.equity > 0 else 0.0
        today = self._guard.result_today(account) or 0.0
        most = self._guard.most_open_risk_pct
        said = {
            "guard": f"risk {share:.1f}% of {most:g}%, today {today:+.2f}%",
            "executor": f"{len(positions)} positions guarded",
        }
        waits = self._waits(now, wake, looked)
        for member in self._mind.members:
            if member.role != "research":
                said[member.id] = waits
        self._mind.live.duties(said)

    def _waits(
        self, now: float, wake: dict[str, tuple[float, float]], looked: dict[str, float]
    ) -> str:
        if weekend_near(now):
            return "the market is closed until Sunday night"
        near = []
        for market in self._config.markets:
            tick = self._broker.tick(market.symbol)
            levels = [level for level in wake.get(market.symbol, ()) if level > 0]
            if tick and levels:
                level = min(levels, key=lambda one: abs(one - tick.bid))
                near.append((abs(level / tick.bid - 1), market.symbol, level))
        if near:
            away, symbol, level = min(near)
            return f"{symbol} is {away:.2%} from {level:g}"
        every = self._config.team.look_minutes * 60
        if every and looked:
            left = max(min(looked.values()) + every - now, 0)
            return f"next look in {round(left / 60)} min"
        return "watches every price"


class NewsWatch(threading.Thread):
    """The researcher at work: reads every new headline, and calls when one of them matters."""

    def __init__(self, mind: Mind, symbols: list[str], call: Callable[[str], None]) -> None:
        super().__init__(daemon=True, name="news-watch")
        self._mind, self._symbols, self._call = mind, symbols, call
        self._known: dict[str, set[str]] = {}
        self.stop = threading.Event()

    def run(self) -> None:
        while not self.stop.wait(_READ_EVERY):
            for symbol in self._symbols:
                try:
                    self.look(symbol)
                except Exception:  # news is a bonus; the decisions read it again anyway
                    log.exception("Could not read the news for %s", symbol)

    def look(self, symbol: str) -> None:
        mind = self._mind
        if mind.is_thinking(symbol) or weekend_near(time.time()):
            return
        findings = mind.read_news(symbol)
        if findings is None:
            return
        # The same story in other words has the same source.
        now = {str(one.get("link") or one.get("title") or one["what"]): one for one in findings}
        known = self._known.get(symbol)
        self._known[symbol] = (known or set()) | set(now)
        fresh = [one for key, one in now.items() if known is not None and key not in known]
        if any(matters(one, symbol) for one in fresh):
            self._call(symbol)


def matters(finding: dict[str, object], symbol: str) -> bool:
    return (
        str(finding["currency"]) in symbol.upper()
        and finding["effect"] != "unclear"
        and finding["strength"] in ("normal", "large")
        and finding["priced_in"] != "yes"
    )
