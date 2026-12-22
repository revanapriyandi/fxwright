"""How the brain reads the market: ATR, regime and features, from closed bars only."""

from __future__ import annotations

import math

import numpy as np

from fxwright.domain import Bars, FloatArray

CONTEXT_BARS = 300  # window the brain sees for every decision
TREND, RANGE, CHAOS = "trend", "range", "chaos"
FEATURES = (
    "efficiency",
    "volatility_ratio",
    "momentum",
    "stretch",
    "spread_cost",
    "hour_sin",
    "hour_cos",
)


def atr(bars: Bars, n: int) -> float:
    high, low, prev = bars.high[-n:], bars.low[-n:], bars.close[-n - 1 : -1]
    return float(np.mean(np.maximum(high, prev) - np.minimum(low, prev)))


def efficiency(close: FloatArray, n: int) -> float:
    """Kaufman efficiency ratio: 1 is a straight line, near 0 is back and forth."""
    window = close[-n - 1 :]
    path = float(np.sum(np.abs(np.diff(window))))
    return abs(float(window[-1] - window[0])) / path if path > 0 else 0.0


def regime(bars: Bars) -> str:
    if atr(bars, 14) > 2.5 * atr(bars, 100):
        return CHAOS
    return TREND if efficiency(bars.close, 48) >= 0.25 else RANGE


def features(bars: Bars, side: int, stop_distance: float) -> list[float]:
    """Meta-filter inputs, expressed relative to signal direction and ATR."""
    unit = atr(bars, 100) or 1.0
    window = bars.close[-50:]
    hour = (int(bars.time[-1]) % 86_400) / 86_400 * 2 * math.pi
    return [
        efficiency(bars.close, 48),
        atr(bars, 14) / unit,
        side * float(bars.close[-1] - bars.close[-25]) / unit,
        side * float(bars.close[-1] - window.mean()) / unit,
        float(bars.spread[-20:].mean()) / stop_distance,
        math.sin(hour),
        math.cos(hour),
    ]
