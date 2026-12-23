"""The decision maker says where the price goes first in markets that nobody trades.

Three markets answer too few such questions to tell skill from luck within a season. The markets the
model learns from anyway answer several times as many. Nothing here can open a position: only `lean`
is written down, and everything else in the answer is dropped.
"""

from __future__ import annotations

import logging
from collections import deque
from collections.abc import Callable
from typing import Any

from fxwright.brain.market_state import CONTEXT_BARS
from fxwright.brain.mind import Mind
from fxwright.brokers.base import Broker, names_at
from fxwright.config import Config, MarketConfig
from fxwright.domain import TIMEFRAMES, Account, Bars, Tick
from fxwright.risk import weekend_near
from fxwright.store import Store
from fxwright.team import Team, settle_by_bars, settle_by_price

log = logging.getLogger(__name__)
_QUOTE_AGE = 60  # seconds
_AGAIN = 3600  # seconds until a market is tried again after an answer without a direction

Facts = Callable[[MarketConfig, Bars, Tick, Account, float], dict[str, Any]]


class Guesses:
    def __init__(
        self, config: Config, broker: Broker, store: Store, mind: Mind, team: Team, facts: Facts
    ) -> None:
        self._config, self._broker, self._store = config, broker, store
        self._mind, self._team, self._facts = mind, team, facts
        self._markets: deque[MarketConfig] = deque()  # known once the broker is connected
        self._ask_after: dict[str, float] = {}
        self._look_after: dict[str, float] = {}  # "": all of them

    def step(self, account: Account, now: float) -> None:
        """One market at a time, so that this never holds up the trading."""
        symbol = ""
        try:
            for answer in self._mind.guesses():
                if tick := self._quote(answer.symbol, now):
                    self._team.write_leans(answer, tick, now)
            if weekend_near(now) or now < self._look_after.get("", 0):
                return
            self._markets = self._markets or self._found()
            if not self._markets:
                self._look_after[""] = now + _AGAIN
                return
            market = self._markets[0]
            self._markets.rotate(-1)
            symbol = market.symbol
            if now >= self._look_after.get(symbol, 0):
                self._look(market, account, now)
        except Exception:  # whatever it is, the markets with money in them come first
            log.exception("No guesses in %s for an hour", symbol or "other markets")
            self._look_after[symbol] = now + _AGAIN

    def _found(self) -> deque[MarketConfig]:
        """Judged like the first market that is traded: same bars, same strategies as evidence."""
        first, traded = self._config.markets[0], {m.symbol for m in self._config.markets}
        names = names_at(self._broker.symbols(), self._config.brain.learning.learn_from, traded)
        return deque(first.model_copy(update={"symbol": name}) for name in names)

    def _quote(self, symbol: str, now: float) -> Tick | None:
        tick = self._broker.tick(symbol)
        return tick if tick and abs(now - tick.time) <= _QUOTE_AGE else None

    def _look(self, market: MarketConfig, account: Account, now: float) -> None:
        symbol = market.symbol
        tick = self._quote(symbol, now)
        bars = self._broker.bars(symbol, market.timeframe, CONTEXT_BARS)
        if tick is None or len(bars) < CONTEXT_BARS:
            return
        settle_by_bars(self._store, symbol, bars, TIMEFRAMES[market.timeframe])
        settle_by_price(self._store, symbol, tick, now)
        is_free = not self._mind.is_busy and not self._mind.is_guessing
        is_due = now >= self._ask_after.get(symbol, 0) and not self._store.open_views(symbol)
        if is_free and is_due and not self._mind.is_on_reserve:
            self._ask_after[symbol] = now + _AGAIN
            self._mind.guess(symbol, self._facts(market, bars, tick, account, now))
