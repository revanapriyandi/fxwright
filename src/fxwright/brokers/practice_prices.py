"""Generated prices for the screens. Only reads the clock, so it can run beside a bot."""

from __future__ import annotations

import time
from collections.abc import Callable

import numpy as np

from fxwright.brokers.base import Funds
from fxwright.brokers.sim import Market, merge
from fxwright.domain import CHART_TIMEFRAMES, Bars, FatalError, Instrument, SymbolSpec

DAY = 86_400
_SPREAD_TICKS = 10


class PracticePrices:
    def __init__(
        self,
        symbols: tuple[str, ...],
        timeframe: str,
        make: Callable[[str], Market],
        clock: Callable[[], float] = time.time,
    ) -> None:
        self._symbols, self._base, self._make, self._clock = symbols, timeframe, make, clock
        self._markets: dict[str, Market] = {}

    def connect(self) -> None: ...

    def close(self) -> None: ...

    def timeframes(self) -> list[str]:
        """Longer bars can be put together from the generated ones, shorter ones cannot."""
        shortest = CHART_TIMEFRAMES[self._base]
        return [name for name, seconds in CHART_TIMEFRAMES.items() if seconds >= shortest]

    def catalog(self) -> list[Instrument]:
        out = []
        for name in self._symbols:
            day = self.candles(name, "D1", 2)
            bid = float(day.close[-1])
            out.append(
                Instrument(
                    name=name,
                    description="Generated prices",
                    group="Practice",
                    digits=5,
                    bid=bid,
                    ask=bid + self._spread(name),
                    change=(bid / float(day.close[0]) - 1) * 100,
                    high=float(day.high[-1]),
                    low=float(day.low[-1]),
                    tradable=True,
                )
            )
        return out

    def quotes(self, symbols: list[str]) -> dict[str, tuple[float, float]]:
        out = {}
        for name in symbols:
            if name in self._symbols:
                bid = float(self.candles(name, self._base, 1).close[-1])
                out[name] = (bid, bid + self._spread(name))
        return out

    def candles(self, symbol: str, timeframe: str, count: int, end: float | None = None) -> Bars:
        if symbol not in self._symbols:
            raise FatalError(f"Practice mode has no {symbol}")
        seconds, step = CHART_TIMEFRAMES[timeframe], CHART_TIMEFRAMES[self._base]
        if seconds < step:
            raise FatalError(f"Practice mode has no bars shorter than {self._base}")
        ratio = seconds // step
        bars = self._until(symbol, end)[-(count + 1) * ratio :]
        return (bars if ratio == 1 else merge(bars, seconds))[-count:]

    def spec(self, symbol: str) -> SymbolSpec:
        return self._market(symbol).spec

    def ping_ms(self) -> float | None:
        return None

    def funds(self) -> Funds | None:
        return None  # only the bot knows, from its own simulated account

    def _market(self, symbol: str) -> Market:
        if symbol not in self._markets:
            self._markets[symbol] = self._make(symbol)
        return self._markets[symbol]

    def _spread(self, symbol: str) -> float:
        return _SPREAD_TICKS * self._market(symbol).spec.tick_size

    def _until(self, symbol: str, end: float | None) -> Bars:
        """All bars up to now. The last one has only happened in part."""
        bars, now = self._market(symbol).bars, self._clock()
        if end is not None and end < now:
            return bars[: int(np.searchsorted(bars.time, end, side="right"))]
        i = int(np.searchsorted(bars.time, now, side="right"))
        shown = bars[:i]
        passed = min((now - int(bars.time[i - 1])) / CHART_TIMEFRAMES[self._base], 1.0)
        open_ = float(bars.open[i - 1])
        close = open_ + passed * (float(bars.close[i - 1]) - open_)
        low = open_ + passed * (float(bars.low[i - 1]) - open_)
        high = open_ + passed * (float(bars.high[i - 1]) - open_)

        def last(values: np.ndarray, value: float) -> np.ndarray:
            return np.append(values[:-1], round(value, 5))

        return Bars(
            shown.time,
            shown.open,
            last(shown.high, high),
            last(shown.low, low),
            last(shown.close, close),
            shown.spread,
        )
