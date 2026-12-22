"""What the indicators say, in numbers that mean the same on every market.

The forecaster learns from them, and the fast checks before a trade read them.
"""

from __future__ import annotations

from typing import Any

import numpy as np

from fxwright.domain import Bars, FloatArray
from fxwright.indicators import compute

# Above zero speaks for rising prices, below zero for falling ones.
DIRECTIONAL = ("rsi", "stochastic", "cci", "macd", "awesome", "band_position", "di")
LEVELS = ("adx", "band_width")
_BARS = 300
_FAR = 50.0


def readings(bars: Bars, unit: FloatArray) -> tuple[FloatArray, FloatArray]:
    """(directional, levels) for every bar. `unit` is the usual range of a bar."""
    upper, middle, lower = _bands(bars)
    adx, plus, minus = compute("adxw", bars)
    macd, signal = compute("macd", bars)
    with np.errstate(invalid="ignore", divide="ignore"):
        directional = np.column_stack(
            [
                compute("rsi", bars)[0] / 50 - 1,
                compute("stochastic", bars)[0] / 50 - 1,
                compute("cci", bars)[0] / 100,
                (macd - signal) / unit,
                compute("ao", bars)[0] / unit,
                2 * (bars.close - middle) / (upper - lower),
                (plus - minus) / 100,
            ]
        )
        levels = np.column_stack([adx / 100, (upper - lower) / unit])
    return _clean(directional, unit), _clean(levels, unit)


def _bands(bars: Bars) -> tuple[FloatArray, FloatArray, FloatArray]:
    lines = np.sort(np.stack(compute("bands", bars)), axis=0)
    return lines[2], lines[1], lines[0]


def _clean(values: FloatArray, unit: FloatArray) -> FloatArray:
    """A market that stands still has no reading, and rounding must not look like a signal."""
    known = np.isfinite(values) & (unit > 0)[:, None]
    return np.where(known, np.clip(values, -_FAR, _FAR), np.nan)


def describe(bars: Bars) -> dict[str, Any]:
    """The chart for a reader of text: rounded figures with names that explain themselves."""
    bars = bars[-_BARS:]
    unit = compute("atr", bars)[0]
    directional, levels = readings(bars, unit)
    now = dict(zip((*DIRECTIONAL, *LEVELS), (*directional[-1], *levels[-1]), strict=True))
    size = float(unit[-1])

    def moved(count: int) -> float | None:
        far_enough = len(bars) > count and np.isfinite(size) and size > 0
        return (
            round(float(bars.close[-1] - bars.close[-1 - count]) / size, 1) if far_enough else None
        )

    def figure(name: str, factor: float = 1, shift: float = 0) -> float | None:
        value = float(now[name])
        return round(value * factor + shift, 1) if np.isfinite(value) else None

    return {
        "change_in_usual_bar_ranges": {f"last_{n}_bars": moved(n) for n in (1, 5, 20, 100)},
        "rsi_0_to_100": figure("rsi", 50, 50),
        "stochastic_0_to_100": figure("stochastic", 50, 50),
        "cci": figure("cci", 100),
        "macd_minus_signal_in_usual_bar_ranges": figure("macd"),
        "position_in_bollinger_bands_minus_1_to_1": figure("band_position"),
        "buyers_minus_sellers_di": figure("di", 100),
        "trend_strength_adx": figure("adx", 100),
    }
