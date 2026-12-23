"""What the AI forecaster learns from: inputs per bar, and how each trade would have ended."""

from __future__ import annotations

import math

import numpy as np

from fxwright.brain import picture
from fxwright.config import CostConfig
from fxwright.data.context import (
    CONTEXT_DIRECTIONAL,
    CONTEXT_LEVELS,
    ContextTable,
)
from fxwright.domain import Bars, FloatArray, IntArray, SymbolSpec
from fxwright.swap import nights

STOP_ATR, REWARD, HOLD_BARS = 2.0, 1.5, 24


WARMUP = 101  # bars needed before every rolling window is full


_HORIZONS = (1, 4, 12, 24, 96)


DIRECTIONAL = (*(f"return_{h}" for h in _HORIZONS), "gap_ma20", "gap_ma100", "range_position")


LEVELS = ("efficiency", "volatility_ratio", "spread", "hour_sin", "hour_cos", "weekday")


NAMES = (
    *DIRECTIONAL,
    *picture.DIRECTIONAL,
    *CONTEXT_DIRECTIONAL,
    *LEVELS,
    *picture.LEVELS,
    *CONTEXT_LEVELS,
    "side",
)


def _windows(x: FloatArray, n: int) -> FloatArray:
    """Trailing windows of length n; the first n-1 rows are NaN."""
    padded = np.concatenate([np.full(n - 1, np.nan), x])
    return np.lib.stride_tricks.sliding_window_view(padded, n)


def _lag(x: FloatArray, n: int) -> FloatArray:
    return np.concatenate([np.full(min(n, len(x)), np.nan), x[: max(len(x) - n, 0)]])


def features(bars: Bars, bar_seconds: int, context: ContextTable) -> tuple[FloatArray, FloatArray]:
    """(directional, levels) for every bar, each row using that bar and older ones only."""
    close, previous = bars.close, _lag(bars.close, 1)
    true_range = np.maximum(bars.high, previous) - np.minimum(bars.low, previous)
    unit = _windows(true_range, 100).mean(axis=1)
    highest, lowest = _windows(bars.high, 48).max(axis=1), _windows(bars.low, 48).min(axis=1)
    path = _windows(np.abs(close - previous), 48).sum(axis=1)
    hour = bars.time % 86_400 / 86_400 * 2 * math.pi
    known = context.at(bars.time + bar_seconds)  # what was public when the bar closed
    split = len(CONTEXT_DIRECTIONAL)
    leaning, strength = picture.readings(bars, unit)
    with np.errstate(invalid="ignore", divide="ignore"):
        directional = np.column_stack(
            [
                *((close - _lag(close, h)) / (unit * math.sqrt(h)) for h in _HORIZONS),
                (close - _windows(close, 20).mean(axis=1)) / unit,
                (close - _windows(close, 100).mean(axis=1)) / unit,
                2 * (close - lowest) / (highest - lowest) - 1,
                leaning,
                known[:, :split],
            ]
        )
        levels = np.column_stack(
            [
                np.abs(close - _lag(close, 48)) / path,
                _windows(true_range, 14).mean(axis=1) / unit,
                _windows(bars.spread, 20).mean(axis=1) / unit,
                np.sin(hour),
                np.cos(hour),
                (bars.time // 86_400 + 3) % 7,
                strength,
                known[:, split:],
            ]
        )
    return directional, levels


def model_rows(directional: FloatArray, levels: FloatArray, side: int) -> FloatArray:
    return np.column_stack([side * directional, levels, np.full(len(levels), side)])


def outcomes(
    bars: Bars, spec: SymbolSpec, costs: CostConfig, side: int
) -> tuple[FloatArray, IntArray]:
    """Triple-barrier result in R for entering after each bar, and the index where it ends.

    Same pessimistic rules as the simulated broker: next open, costs paid, SL before TP.
    """
    n = len(bars)
    result, ends = np.full(n, np.nan), np.full(n, n, dtype=np.int64)
    if n < WARMUP + 2:
        return result, ends
    previous = _lag(bars.close, 1)
    true_range = np.maximum(bars.high, previous) - np.minimum(bars.low, previous)
    stop = STOP_ATR * _windows(true_range, 14).mean(axis=1)
    entry_at = np.minimum(np.arange(n) + 1, n - 1)
    spread = np.maximum(bars.spread, costs.min_spread_ticks * spec.tick_size)
    slip = costs.slippage_ticks * spec.tick_size
    as_price = spec.tick_size / spec.tick_value  # money per lot to a price distance
    fee = costs.commission_per_lot * as_price
    nightly = (spec.nightly_charge(side) + costs.swap_per_lot_night) * as_price
    quote = bars.open[entry_at] + (spread[entry_at] if side > 0 else 0)
    entry = quote + side * slip
    open_, last = np.arange(n) + HOLD_BARS < n, np.arange(n) + HOLD_BARS
    alive = open_ & np.isfinite(stop) & (stop > 0)
    stop = np.where(alive, stop, np.nan)  # flat, dead markets have no usable stop
    for step in range(1, HOLD_BARS + 1):
        at = np.minimum(np.arange(n) + step, n - 1)
        shift = np.zeros(n) if side > 0 else spread[at]
        worst = (bars.low[at] if side > 0 else bars.high[at]) + shift
        best = (bars.high[at] if side > 0 else bars.low[at]) + shift
        lost = alive & (side * (worst - quote) <= -stop)
        won = alive & ~lost & (side * (best - quote) >= REWARD * stop)
        for hit, distance in ((lost, -stop - slip), (won, REWARD * stop)):
            move = side * (quote - entry) + distance - fee
            result[hit] = (move / stop)[hit]
            ends[hit] = at[hit]
        alive &= ~(lost | won)
    exit_price = bars.close[np.minimum(last, n - 1)] + (0 if side > 0 else spread)
    timeout = side * (exit_price - entry) - slip - fee
    result[alive] = (timeout / stop)[alive]
    ends[alive] = last[alive]
    if nightly:
        held = nights(bars.time[entry_at], bars.time[np.minimum(ends, n - 1)])
        result -= nightly * held / stop
    return result, ends
