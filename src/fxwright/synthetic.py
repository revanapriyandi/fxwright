"""Synthetic markets for tests and for trying the bot without a broker. Not real prices."""

from __future__ import annotations

import numpy as np

from fxwright.brokers.sim import Market
from fxwright.domain import TIMEFRAMES, Bars, SymbolSpec

EURUSD = SymbolSpec(
    name="EURUSD",
    tick_size=0.00001,
    tick_value=1.0,
    volume_min=0.01,
    volume_step=0.01,
    volume_max=100.0,
)


def synthetic_market(
    count: int = 12_000,
    timeframe: str = "H1",
    trend: float = 0.0,
    seed: int = 1,
    start: int = 1_577_923_200,
) -> Market:
    """A random walk, or a genuinely trending market when `trend` > 0 (drift per bar in sigmas)."""
    rng = np.random.default_rng(seed)
    seconds, sigma, sub = TIMEFRAMES[timeframe], 0.0010, 12
    monday = start // 604_800 * 604_800 + 4 * 86_400
    slots = monday + seconds * np.arange(int(count * 1.5) + 200)
    week = (slots - monday) % 604_800
    times = slots[week < 5 * 86_400 - 3 * 3600][:count]  # closed from Friday 21:00 UTC

    # Drift switches direction every ~100 bars, long enough for a trend follower to catch.
    flips = rng.random(count) < 0.01
    direction = np.where(np.cumsum(flips) % 2 == 0, 1.0, -1.0)
    steps = rng.normal(0, sigma / np.sqrt(sub), (count, sub))
    steps += (direction * trend * sigma / sub)[:, None]
    path = 1.10 * np.exp(np.cumsum(steps.ravel()) * 0.9).reshape(count, sub)
    close = path[:, -1]
    open_ = np.concatenate([[1.10], close[:-1]])
    bars = Bars(
        time=times.astype(np.int64),
        open=open_,
        high=np.maximum(path.max(axis=1), open_),
        low=np.minimum(path.min(axis=1), open_),
        close=close,
        spread=np.full(count, 0.0001),
    )
    return Market(bars, EURUSD)
