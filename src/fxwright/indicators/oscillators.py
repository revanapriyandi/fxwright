"""Oscillators."""

from __future__ import annotations

import numpy as np

from fxwright.domain import Bars, FloatArray
from fxwright.indicators.core import (
    Line,
    Param,
    ago,
    ema,
    indicator,
    rolling,
    sma,
    smma,
    true_range,
    typical,
    volume,
)

Lines = tuple[FloatArray, ...]
PERIOD = Param("period", 14, 2)
SHORT = Param("period", 13, 2)
MACD = (Param("fast", 12, 2), Param("slow", 26, 2), Param("signal", 9, 1))


@indicator("atr", "Average True Range", "oscillators", PERIOD, lines=(Line("ATR"),))
def atr(bars: Bars, period: int) -> Lines:
    return (sma(true_range(bars), period),)


@indicator(
    "rsi", "Relative Strength Index", "oscillators", PERIOD, lines=(Line("RSI"),), levels=(30, 70)
)
def rsi(bars: Bars, period: int) -> Lines:
    move = np.diff(bars.close, prepend=np.nan)
    up, down = smma(np.maximum(move, 0), period), smma(np.maximum(-move, 0), period)
    return (100 * up / (up + down),)


@indicator("macd", "MACD", "oscillators", *MACD, lines=(Line("MACD", "bars"), Line("Signal")))
def macd(bars: Bars, fast: int, slow: int, signal: int) -> Lines:
    main = ema(bars.close, fast) - ema(bars.close, slow)
    return main, sma(main, signal)


@indicator(
    "osma", "Moving Average of Oscillator", "oscillators", *MACD, lines=(Line("OsMA", "bars"),)
)
def osma(bars: Bars, fast: int, slow: int, signal: int) -> Lines:
    main, average = macd(bars, fast, slow, signal)
    return (main - average,)


@indicator(
    "stochastic",
    "Stochastic Oscillator",
    "oscillators",
    Param("k", 5, 1),
    Param("d", 3, 1),
    Param("slowing", 3, 1),
    lines=(Line("%K"), Line("%D")),
    levels=(20, 80),
)
def stochastic(bars: Bars, k: int, d: int, slowing: int) -> Lines:
    low, high = rolling(bars.low, k, np.min), rolling(bars.high, k, np.max)
    main = 100 * sma(bars.close - low, slowing) / sma(high - low, slowing)
    return main, sma(main, d)


@indicator(
    "cci",
    "Commodity Channel Index",
    "oscillators",
    PERIOD,
    lines=(Line("CCI"),),
    levels=(-100, 100),
)
def cci(bars: Bars, period: int) -> Lines:
    price = typical(bars)

    def spread(windows: FloatArray, axis: int) -> FloatArray:
        middle = windows.mean(axis=axis, keepdims=True)
        out: FloatArray = np.abs(windows - middle).mean(axis=axis)
        return out

    return ((price - sma(price, period)) / (0.015 * rolling(price, period, spread)),)


@indicator("momentum", "Momentum", "oscillators", PERIOD, lines=(Line("Momentum"),), levels=(100,))
def momentum(bars: Bars, period: int) -> Lines:
    return (100 * bars.close / ago(bars.close, period),)


@indicator(
    "wpr", "Williams' Percent Range", "oscillators", PERIOD, lines=(Line("%R"),), levels=(-80, -20)
)
def percent_range(bars: Bars, period: int) -> Lines:
    high, low = rolling(bars.high, period, np.max), rolling(bars.low, period, np.min)
    return (-100 * (high - bars.close) / (high - low),)


@indicator("demarker", "DeMarker", "oscillators", PERIOD, lines=(Line("DeM"),), levels=(0.3, 0.7))
def demarker(bars: Bars, period: int) -> Lines:
    up = sma(np.maximum(np.diff(bars.high, prepend=bars.high[:1]), 0), period)
    down = sma(np.maximum(-np.diff(bars.low, prepend=bars.low[:1]), 0), period)
    return (up / (up + down),)


@indicator("bulls", "Bulls Power", "oscillators", SHORT, lines=(Line("Bulls", "bars"),))
def bulls(bars: Bars, period: int) -> Lines:
    return (bars.high - ema(bars.close, period),)


@indicator("bears", "Bears Power", "oscillators", SHORT, lines=(Line("Bears", "bars"),))
def bears(bars: Bars, period: int) -> Lines:
    return (bars.low - ema(bars.close, period),)


@indicator("force", "Force Index", "oscillators", SHORT, lines=(Line("Force"),), levels=(0,))
def force(bars: Bars, period: int) -> Lines:
    average = sma(bars.close, period)
    return (volume(bars) * (average - ago(average, 1)),)


@indicator(
    "chaikin",
    "Chaikin Oscillator",
    "oscillators",
    Param("fast", 3, 1),
    Param("slow", 10, 2),
    lines=(Line("CHO"),),
    levels=(0,),
)
def chaikin(bars: Bars, fast: int, slow: int) -> Lines:
    flow = accumulation(bars)
    return (ema(flow, fast) - ema(flow, slow),)


def accumulation(bars: Bars) -> FloatArray:
    """Volume counted as buying or selling by where the bar closed within its range."""
    span = bars.high - bars.low
    place = np.divide(
        2 * bars.close - bars.low - bars.high, span, out=np.zeros(len(bars)), where=span > 0
    )
    out: FloatArray = np.cumsum(place * volume(bars))
    return out


@indicator(
    "trix", "Triple Exponential Average", "oscillators", PERIOD, lines=(Line("TRIX"),), levels=(0,)
)
def trix(bars: Bars, period: int) -> Lines:
    three = ema(ema(ema(bars.close, period), period), period)
    return ((three / ago(three, 1) - 1) * 100,)


@indicator(
    "rvi",
    "Relative Vigor Index",
    "oscillators",
    Param("period", 10, 2),
    lines=(Line("RVI"), Line("Signal")),
    levels=(0,),
)
def vigor(bars: Bars, period: int) -> Lines:
    def weighted(x: FloatArray) -> FloatArray:
        return (x + 2 * ago(x, 1) + 2 * ago(x, 2) + ago(x, 3)) / 6

    body, span = weighted(bars.close - bars.open), weighted(bars.high - bars.low)
    main = sma(body, period) / sma(span, period)
    return main, weighted(main)
