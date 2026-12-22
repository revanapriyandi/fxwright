"""Practice broker: generated prices in real time, for trying the bot without an account.

The prices are random with artificial trends. Results say nothing about real markets.
"""

from __future__ import annotations

import json
import time
import zlib
from collections.abc import Callable
from dataclasses import asdict, replace
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from fxwright import synthetic
from fxwright.brokers.base import register_broker
from fxwright.brokers.practice_prices import PracticePrices
from fxwright.brokers.sim import Market, SimBroker
from fxwright.config import Config
from fxwright.domain import (
    TIMEFRAMES,
    BrokerError,
    ClosedTrade,
    FatalError,
    Order,
    Position,
    SendResult,
    SymbolSpec,
    Tick,
)
from fxwright.files import read, write

SYMBOLS = ("EURUSD", "GBPUSD", "AUDUSD", "USDCAD")
_YEARS_BACK, _YEARS_AHEAD, _TREND = 2, 2, 0.15


def _market(symbol: str, timeframe: str, now: float) -> Market:
    # ponytail: anchored to the calendar year, so prices jump once at New Year.
    start = datetime(datetime.fromtimestamp(now, UTC).year - _YEARS_BACK, 1, 1, tzinfo=UTC)
    count = int((_YEARS_BACK + _YEARS_AHEAD) * 260 * 86_400 / TIMEFRAMES[timeframe])
    seed = zlib.crc32(symbol.encode())
    market = synthetic.synthetic_market(count, timeframe, _TREND, seed, int(start.timestamp()))
    return Market(market.bars, replace(market.spec, name=symbol))


class PracticeBroker(SimBroker):
    """The simulator on a real clock. Its account survives restarts in a small JSON file."""

    def __init__(self, config: Config, clock: Callable[[], float] = time.time) -> None:
        now = clock()
        if len({m.timeframe for m in config.markets}) > 1:
            raise FatalError("Practice mode needs the same timeframe for every market.")
        markets = {m.symbol: _market(m.symbol, m.timeframe, now) for m in config.markets}
        super().__init__(markets, config.costs, config.broker.practice_balance)
        self._clock = clock
        self._seconds = {m.symbol: TIMEFRAMES[m.timeframe] for m in config.markets}
        self._times = np.array(self.timeline())
        self._file: Path = config.data_dir / "practice.json"
        self.set_time(int(self._times[np.searchsorted(self._times, now, side="right") - 1]))
        if self._file.exists():
            self._restore()

    def _restore(self) -> None:
        state = json.loads(read(self._file))
        positions = [Position(**p) for p in state["open"]]
        self._balance, self._next_ticket = state["balance"], state["next_ticket"]
        self._open = {p.ticket: p for p in positions if p.symbol in self._markets}
        self._closed = {t["ticket"]: ClosedTrade(**t) for t in state["closed"]}
        self._tags = state["tags"]
        self._index = dict.fromkeys(self._markets, 0)
        self.set_time(state["now"])  # the bars missed meanwhile are played out by now()

    def _save(self) -> None:
        state = {
            "now": self._now,
            "balance": self._balance,
            "next_ticket": self._next_ticket,
            "open": [asdict(p) for p in self._open.values()],
            "closed": [asdict(t) for t in list(self._closed.values())[-200:]],
            "tags": dict(list(self._tags.items())[-200:]),
        }
        write(self._file, json.dumps(state))

    def now(self) -> float:
        now = self._clock()
        first, last = np.searchsorted(self._times, [self._now, now], side="right")
        for moment in self._times[first:last].tolist():
            self.settle()  # the bar that just finished
            self.set_time(moment)
        return now

    def symbols(self) -> list[str]:
        return list(SYMBOLS)

    def spec(self, symbol: str) -> SymbolSpec:
        if symbol not in self._markets:
            raise BrokerError(f"Practice mode has no {symbol}")
        return super().spec(symbol)

    def tick(self, symbol: str) -> Tick | None:
        now, bar = self._clock(), self._current(symbol)
        if bar is None or now >= self._now + self._seconds[symbol]:
            return None  # weekend
        price = self._price(symbol, now)
        return Tick(now, price, price + bar[3])

    def _price(self, symbol: str, now: float) -> float:
        """Between the bar's open and close, in proportion to the time passed."""
        bars, i = self._markets[symbol].bars, self._index[symbol]
        i = min(i, len(bars) - 1)
        share = min(max((now - int(bars.time[i])) / self._seconds[symbol], 0.0), 1.0)
        return float(bars.open[i] + share * (bars.close[i] - bars.open[i]))

    def _floating(self, p: Position) -> float:
        return self._pnl(p, self._price(p.symbol, self._clock()))

    def prices(self) -> PracticePrices:
        timeframe, now = next(iter(self._seconds)), self._clock()
        frame = next(k for k, v in TIMEFRAMES.items() if v == self._seconds[timeframe])
        return PracticePrices(SYMBOLS, frame, lambda name: _market(name, frame, now), self._clock)

    def send(self, order: Order) -> SendResult:
        result = super().send(order)
        self._save()
        return result

    def _finish(self, p: Position, price: float) -> None:
        super()._finish(p, price)
        self._save()


@register_broker("practice")
def _create(config: Config) -> PracticeBroker:
    return PracticeBroker(config)
