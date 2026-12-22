"""Trend indicators."""

from __future__ import annotations

import numpy as np

from fxwright.domain import Bars, FloatArray
from fxwright.indicators.core import (
    Line,
    Param,
    ago,
    ema,
    empty,
    indicator,
    rolling,
    sma,
    smma,
    true_range,
)

PERIOD = Param("period", 14, 2)
Lines = tuple[FloatArray, ...]


@indicator(
    "ma", "Moving Average", "trend", Param("period", 20, 1), lines=(Line("MA"),), on_price=True
)
def moving_average(bars: Bars, period: int) -> Lines:
    return (sma(bars.close, period),)


@indicator(
    "ema", "Exponential MA", "trend", Param("period", 20, 1), lines=(Line("EMA"),), on_price=True
)
def exponential_average(bars: Bars, period: int) -> Lines:
    return (ema(bars.close, period),)


@indicator(
    "bands",
    "Bollinger Bands",
    "trend",
    Param("period", 20, 2),
    Param("deviation", 2, 1, 10),
    lines=(Line("Middle"), Line("Upper"), Line("Lower")),
    on_price=True,
)
def bollinger(bars: Bars, period: int, deviation: int) -> Lines:
    middle, spread = sma(bars.close, period), rolling(bars.close, period, np.std)
    return middle, middle + deviation * spread, middle - deviation * spread


@indicator(
    "envelopes",
    "Envelopes",
    "trend",
    PERIOD,
    Param("percent", 0.1, 0.01, 10),
    lines=(Line("Upper"), Line("Lower")),
    on_price=True,
)
def envelopes(bars: Bars, period: int, percent: float) -> Lines:
    middle = sma(bars.close, period)
    return middle * (1 + percent / 100), middle * (1 - percent / 100)


@indicator("dema", "Double Exponential MA", "trend", PERIOD, lines=(Line("DEMA"),), on_price=True)
def double_exponential(bars: Bars, period: int) -> Lines:
    one = ema(bars.close, period)
    return (2 * one - ema(one, period),)


@indicator("tema", "Triple Exponential MA", "trend", PERIOD, lines=(Line("TEMA"),), on_price=True)
def triple_exponential(bars: Bars, period: int) -> Lines:
    one = ema(bars.close, period)
    two = ema(one, period)
    return (3 * one - 3 * two + ema(two, period),)


@indicator(
    "ichimoku",
    "Ichimoku Kinko Hyo",
    "trend",
    Param("tenkan", 9, 2),
    Param("kijun", 26, 2),
    Param("senkou", 52, 2),
    lines=(
        Line("Tenkan-sen"),
        Line("Kijun-sen"),
        Line("Senkou Span A", shift=26),
        Line("Senkou Span B", shift=26),
        Line("Chikou Span", shift=-26),
    ),
    on_price=True,
)
def ichimoku(bars: Bars, tenkan: int, kijun: int, senkou: int) -> Lines:
    def middle(n: int) -> FloatArray:
        return (rolling(bars.high, n, np.max) + rolling(bars.low, n, np.min)) / 2

    fast, slow = middle(tenkan), middle(kijun)
    return fast, slow, (fast + slow) / 2, middle(senkou), bars.close


@indicator(
    "sar",
    "Parabolic SAR",
    "trend",
    Param("step", 0.02, 0.001, 1),
    Param("maximum", 0.2, 0.01, 1),
    lines=(Line("SAR", "dots"),),
    on_price=True,
)
def parabolic(bars: Bars, step: float, maximum: float) -> Lines:
    n, out = len(bars), empty(len(bars))
    if n < 2:
        return (out,)
    high, low = bars.high, bars.low
    rising, pace = bool(bars.close[1] >= bars.close[0]), step
    sar, extreme = (float(low[0]), float(high[0])) if rising else (float(high[0]), float(low[0]))
    for i in range(1, n):
        sar += pace * (extreme - sar)
        before = slice(max(i - 2, 0), i)
        if rising:
            sar = min(sar, float(low[before].min()))
            turned = low[i] < sar
        else:
            sar = max(sar, float(high[before].max()))
            turned = high[i] > sar
        if turned:
            rising, sar, pace = not rising, extreme, step
            extreme = float(high[i] if rising else low[i])
        elif rising and high[i] > extreme:
            extreme, pace = float(high[i]), min(pace + step, maximum)
        elif not rising and low[i] < extreme:
            extreme, pace = float(low[i]), min(pace + step, maximum)
        out[i] = sar
    return (out,)


@indicator("stddev", "Standard Deviation", "trend", Param("period", 20, 2), lines=(Line("StdDev"),))
def deviation(bars: Bars, period: int) -> Lines:
    return (rolling(bars.close, period, np.std),)


def _directional(bars: Bars, period: int, average: object) -> Lines:
    up = np.diff(bars.high, prepend=bars.high[:1])
    down = -np.diff(bars.low, prepend=bars.low[:1])
    plus = np.where((up > down) & (up > 0), up, 0.0)
    minus = np.where((down > up) & (down > 0), down, 0.0)
    smoothed = smma if average == "wilder" else ema
    span = smoothed(true_range(bars), period)
    rise, fall = 100 * smoothed(plus, period) / span, 100 * smoothed(minus, period) / span
    strength = 100 * np.abs(rise - fall) / (rise + fall)
    return smoothed(strength, period), rise, fall


_ADX = (Line("ADX"), Line("+DI"), Line("-DI"))


@indicator("adx", "Average Directional Movement", "trend", PERIOD, lines=_ADX, levels=(25,))
def adx(bars: Bars, period: int) -> Lines:
    return _directional(bars, period, "ema")


@indicator("adxw", "ADX by Welles Wilder", "trend", PERIOD, lines=_ADX, levels=(25,))
def adx_wilder(bars: Bars, period: int) -> Lines:
    return _directional(bars, period, "wilder")


@indicator("frama", "Fractal Adaptive MA", "trend", PERIOD, lines=(Line("FrAMA"),), on_price=True)
def fractal_average(bars: Bars, period: int) -> Lines:
    def width(high: FloatArray, low: FloatArray, n: int) -> FloatArray:
        return (rolling(high, n, np.max) - rolling(low, n, np.min)) / n

    now = width(bars.high, bars.low, period)
    both = width(bars.high, bars.low, 2 * period)
    dimension = (np.log(now + ago(now, period)) - np.log(both)) / np.log(2)
    alpha = np.clip(np.exp(-4.6 * (dimension - 1)), 0.01, 1)
    out = empty(len(bars))
    value = np.nan
    for i in np.flatnonzero(~np.isnan(alpha)):
        price = float(bars.close[i])
        value = price if np.isnan(value) else value + alpha[i] * (price - value)
        out[i] = value
    return (out,)


@indicator(
    "vidya",
    "Variable Index Dynamic Average",
    "trend",
    Param("momentum", 9, 2),
    Param("period", 12, 2),
    lines=(Line("VIDYA"),),
    on_price=True,
)
def vidya(bars: Bars, momentum: int, period: int) -> Lines:
    move = np.diff(bars.close, prepend=bars.close[:1])
    up = sma(np.maximum(move, 0), momentum)
    down = sma(np.maximum(-move, 0), momentum)
    factor = np.nan_to_num(np.abs((up - down) / (up + down))) * 2 / (period + 1)
    out = empty(len(bars))
    value = float(bars.close[0]) if len(bars) else np.nan
    for i in range(len(bars)):
        value += factor[i] * (float(bars.close[i]) - value)
        out[i] = value
    out[: momentum - 1] = np.nan
    return (out,)


@indicator(
    "ama",
    "Adaptive Moving Average",
    "trend",
    Param("period", 9, 2),
    Param("fast", 2, 1),
    Param("slow", 30, 2),
    lines=(Line("AMA"),),
    on_price=True,
)
def adaptive_average(bars: Bars, period: int, fast: int, slow: int) -> Lines:
    move = np.abs(np.diff(bars.close, prepend=bars.close[:1]))
    straight = np.abs(bars.close - ago(bars.close, period)) / (sma(move, period) * period)
    quick, lazy = 2 / (fast + 1), 2 / (slow + 1)
    alpha = np.nan_to_num(straight * (quick - lazy) + lazy) ** 2
    out = empty(len(bars))
    value = float(bars.close[0]) if len(bars) else np.nan
    for i in range(len(bars)):
        value += alpha[i] * (float(bars.close[i]) - value)
        out[i] = value
    out[:period] = np.nan
    return (out,)
