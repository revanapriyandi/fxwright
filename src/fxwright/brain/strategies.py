"""Strategies propose a direction. Adding one takes a single class decorated with @strategy.

Contract: read only `bars` (all closed), keep no internal state, never decide volume. That is
what makes backtest and live trading reach the same decision.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from itertools import product
from typing import ClassVar, NamedTuple

import numpy as np

from fxwright.brain.market_state import RANGE, TREND, atr
from fxwright.domain import Bars, FatalError


class Setup(NamedTuple):
    side: int
    stop_distance: float
    target_distance: float


class Strategy(ABC):
    name: ClassVar[str]
    regimes: ClassVar[frozenset[str]]
    max_hold_bars: int
    longest_bar: ClassVar[int] = 86_400  # seconds; on longer bars its pattern cannot appear
    # Parameter choices tried while learning. Small on purpose: the more combinations, the
    # easier it is to find a fluke.
    grid: ClassVar[dict[str, tuple[float, ...]]]

    def __init__(self, params: dict[str, float]) -> None:
        if set(params) != set(self.grid):
            raise FatalError(f"{self.name} needs parameters {sorted(self.grid)}")
        self.params = params

    @classmethod
    def combinations(cls) -> list[dict[str, float]]:
        return [dict(zip(cls.grid, values, strict=True)) for values in product(*cls.grid.values())]

    @abstractmethod
    def setup(self, bars: Bars) -> Setup | None:
        """Proposal for the bar that just closed, or None."""


STRATEGIES: dict[str, type[Strategy]] = {}
_IDEAS: dict[str, type[Strategy]] = {}  # only for `fxwright research`, and offered nowhere else


def strategy(cls: type[Strategy]) -> type[Strategy]:
    STRATEGIES[cls.name] = cls
    return cls


def idea(cls: type[Strategy]) -> type[Strategy]:
    _IDEAS[cls.name] = cls
    return cls


def get_strategy(name: str) -> type[Strategy]:
    try:
        return {**_IDEAS, **STRATEGIES}[name]
    except KeyError:
        known = ", ".join(sorted(STRATEGIES))
        raise FatalError(f"Unknown strategy '{name}'. Available: {known}") from None


@strategy
class TrendBreakout(Strategy):
    """Follow the trend: first close beyond the N-bar high or low."""

    name = "trend_breakout"
    regimes = frozenset({TREND})
    max_hold_bars = 72
    grid: ClassVar = {"lookback": (24, 55), "stop_atr": (1.5, 2.5), "reward": (1.5, 3.0)}

    def setup(self, bars: Bars) -> Setup | None:
        n = int(self.params["lookback"])
        close, prev = bars.close[-1], bars.close[-2]
        stop = self.params["stop_atr"] * atr(bars, 14)
        target = self.params["reward"] * stop
        if close > bars.high[-n - 1 : -1].max() and prev <= bars.high[-n - 2 : -2].max():
            return Setup(1, stop, target)
        if close < bars.low[-n - 1 : -1].min() and prev >= bars.low[-n - 2 : -2].min():
            return Setup(-1, stop, target)
        return None


@strategy
class SessionBreakout(Strategy):
    """First break of the Asian range (00-07 UTC) during the London morning (07-12 UTC)."""

    name = "session_breakout"
    regimes = frozenset({TREND, RANGE})
    max_hold_bars = 24
    longest_bar = 2 * 3600  # it needs three bars between 00 and 07 UTC
    grid: ClassVar = {"stop_range": (0.5, 1.0), "reward": (1.5, 2.5)}

    def setup(self, bars: Bars) -> Setup | None:
        hour = int(bars.time[-1]) % 86_400 // 3600
        if not 7 <= hour < 12:
            return None
        midnight = bars.time[-1] // 86_400 * 86_400
        first, open_, last = np.searchsorted(
            bars.time, [midnight, midnight + 7 * 3600, bars.time[-1]]
        )
        if open_ - first < 3:
            return None
        high = bars.high[first:open_].max()
        low = bars.low[first:open_].min()
        earlier = bars.close[open_:last]
        if np.any((earlier > high) | (earlier < low)):
            return None  # today's breakout has already happened
        close = bars.close[-1]
        side = 1 if close > high else -1 if close < low else 0
        if side == 0:
            return None
        stop = max(self.params["stop_range"] * float(high - low), atr(bars, 14))
        return Setup(side, stop, self.params["reward"] * stop)


@strategy
class MeanReversion(Strategy):
    """Fade the stretch: an overextended price starts moving back inside the band."""

    name = "mean_reversion"
    regimes = frozenset({RANGE})
    max_hold_bars = 24
    grid: ClassVar = {"z": (2.0, 2.5), "stop_atr": (1.5, 2.5)}

    def setup(self, bars: Bars) -> Setup | None:
        window, before = bars.close[-50:], bars.close[-51:-1]
        std, std_before = float(window.std()), float(before.std())
        if std <= 0 or std_before <= 0:
            return None
        now = float(window[-1] - window.mean()) / std
        prev = float(before[-1] - before.mean()) / std_before
        limit = self.params["z"]
        if not (abs(prev) >= limit > abs(now)) or prev * now <= 0:
            return None
        stop = self.params["stop_atr"] * atr(bars, 14)
        target = abs(now) * std  # back to the mean
        return Setup(-1 if now > 0 else 1, stop, target) if target >= 0.75 * stop else None
