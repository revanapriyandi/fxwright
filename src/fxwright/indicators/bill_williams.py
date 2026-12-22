"""The indicators of Bill Williams."""

from __future__ import annotations

import numpy as np

from fxwright.domain import Bars, FloatArray
from fxwright.indicators.core import Line, Param, empty, indicator, median, sma, smma, volume

Lines = tuple[FloatArray, ...]
JAWS = (Param("jaw", 13, 2), Param("teeth", 8, 2), Param("lips", 5, 2))


@indicator("ao", "Awesome Oscillator", "bill_williams", lines=(Line("AO", "bars"),))
def awesome(bars: Bars) -> Lines:
    return (sma(median(bars), 5) - sma(median(bars), 34),)


@indicator("ac", "Accelerator Oscillator", "bill_williams", lines=(Line("AC", "bars"),))
def accelerator(bars: Bars) -> Lines:
    (main,) = awesome(bars)
    return (main - sma(main, 5),)


@indicator(
    "alligator",
    "Alligator",
    "bill_williams",
    *JAWS,
    lines=(Line("Jaws", shift=8), Line("Teeth", shift=5), Line("Lips", shift=3)),
    on_price=True,
)
def alligator(bars: Bars, jaw: int, teeth: int, lips: int) -> Lines:
    price = median(bars)
    return smma(price, jaw), smma(price, teeth), smma(price, lips)


@indicator(
    "gator",
    "Gator Oscillator",
    "bill_williams",
    *JAWS,
    lines=(Line("Up", "bars"), Line("Down", "bars")),
)
def gator(bars: Bars, jaw: int, teeth: int, lips: int) -> Lines:
    def shifted(x: FloatArray, n: int) -> FloatArray:
        return np.concatenate([empty(min(n, len(x))), x[:-n]])

    lines = alligator(bars, jaw, teeth, lips)
    a, b, c = (shifted(x, n) for x, n in zip(lines, (8, 5, 3), strict=True))
    return np.abs(a - b), -np.abs(b - c)


@indicator(
    "fractals",
    "Fractals",
    "bill_williams",
    lines=(Line("Up", "dots"), Line("Down", "dots")),
    on_price=True,
)
def fractals(bars: Bars) -> Lines:
    """A high or low with two lower highs or higher lows on both sides."""
    n, up, down = len(bars), empty(len(bars)), empty(len(bars))
    if n >= 5:
        i = np.arange(2, n - 2)
        top, bottom = bars.high[i], bars.low[i]
        beside = [i - 2, i - 1, i + 1, i + 2]
        is_top = np.all([top > bars.high[j] for j in beside], axis=0)
        is_bottom = np.all([bottom < bars.low[j] for j in beside], axis=0)
        up[i[is_top]], down[i[is_bottom]] = top[is_top], bottom[is_bottom]
    return up, down


@indicator("bwmfi", "Market Facilitation Index", "bill_williams", lines=(Line("BW MFI", "bars"),))
def facilitation(bars: Bars) -> Lines:
    count = volume(bars)
    return (np.divide(bars.high - bars.low, count, out=empty(len(bars)), where=count > 0),)
