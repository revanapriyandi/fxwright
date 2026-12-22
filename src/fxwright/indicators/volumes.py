"""Volume indicators. In forex the volume counts price changes, not money."""

from __future__ import annotations

import numpy as np

from fxwright.domain import Bars, FloatArray
from fxwright.indicators.core import Line, Param, indicator, sma, typical, volume
from fxwright.indicators.oscillators import accumulation

Lines = tuple[FloatArray, ...]


@indicator("volumes", "Volumes", "volumes", lines=(Line("Volume", "bars"),))
def volumes(bars: Bars) -> Lines:
    return (volume(bars),)


@indicator("obv", "On Balance Volume", "volumes", lines=(Line("OBV"),))
def on_balance(bars: Bars) -> Lines:
    return (np.cumsum(np.sign(np.diff(bars.close, prepend=bars.close[:1])) * volume(bars)),)


@indicator("ad", "Accumulation/Distribution", "volumes", lines=(Line("A/D"),))
def accumulation_distribution(bars: Bars) -> Lines:
    return (accumulation(bars),)


@indicator(
    "mfi",
    "Money Flow Index",
    "volumes",
    Param("period", 14, 2),
    lines=(Line("MFI"),),
    levels=(20, 80),
)
def money_flow(bars: Bars, period: int) -> Lines:
    price = typical(bars)
    move, flow = np.diff(price, prepend=price[:1]), price * volume(bars)
    up = sma(np.where(move > 0, flow, 0.0), period)
    down = sma(np.where(move < 0, flow, 0.0), period)
    return (100 * up / (up + down),)
