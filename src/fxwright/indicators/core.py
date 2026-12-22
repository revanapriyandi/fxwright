"""What an indicator is, and the building blocks they share."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from typing import Any, Literal

import numpy as np

from fxwright.domain import Bars, FloatArray

Style = Literal["line", "bars", "dots"]
Compute = Callable[..., tuple[FloatArray, ...]]


@dataclass(frozen=True, slots=True)
class Param:
    name: str
    default: float
    low: float = 1
    high: float = 500


@dataclass(frozen=True, slots=True)
class Line:
    name: str
    style: Style = "line"
    shift: int = 0  # bars to the right


@dataclass(frozen=True, slots=True)
class Indicator:
    id: str
    name: str
    group: Literal["trend", "oscillators", "volumes", "bill_williams"]
    compute: Compute = field(repr=False)
    params: tuple[Param, ...]
    lines: tuple[Line, ...]
    on_price: bool  # drawn over the candles instead of in a pane of its own
    levels: tuple[float, ...] = ()

    def describe(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "group": self.group,
            "on_price": self.on_price,
            "levels": list(self.levels),
            "params": [
                {"name": p.name, "default": p.default, "low": p.low, "high": p.high}
                for p in self.params
            ],
            "lines": [{"name": x.name, "style": x.style, "shift": x.shift} for x in self.lines],
        }


INDICATORS: dict[str, Indicator] = {}


def indicator(
    id: str,
    name: str,
    group: Any,
    *params: Param,
    lines: tuple[Line, ...],
    on_price: bool = False,
    levels: tuple[float, ...] = (),
) -> Callable[[Compute], Compute]:
    def add(function: Compute) -> Compute:
        INDICATORS[id] = Indicator(id, name, group, function, params, lines, on_price, levels)
        return function

    return add


def compute(id: str, bars: Bars, given: Mapping[str, float] | None = None) -> list[FloatArray]:
    """One array per line, as long as the bars, with NaN where there is no value yet."""
    found = INDICATORS[id]
    values = {}
    for p in found.params:
        value = min(max(float((given or {}).get(p.name, p.default)), p.low), p.high)
        values[p.name] = int(value) if float(p.default).is_integer() else value
    with np.errstate(divide="ignore", invalid="ignore"):
        return [np.asarray(line, float) for line in found.compute(bars, **values)]


# --- building blocks ---
def empty(n: int) -> FloatArray:
    return np.full(n, np.nan)


def sma(x: FloatArray, n: int) -> FloatArray:
    out, start = empty(len(x)), first_known(x)
    known = x[start:]
    if len(known) >= n:
        total = np.cumsum(np.insert(known, 0, 0.0))
        out[start + n - 1 :] = (total[n:] - total[:-n]) / n
    return out


def smooth(x: FloatArray, alpha: float, n: int) -> FloatArray:
    """Exponential smoothing that starts from the average of the first n values."""
    out, start = empty(len(x)), first_known(x)
    if len(x) - start < n:
        return out
    value = float(np.mean(x[start : start + n]))
    out[start + n - 1] = value
    for i in range(start + n, len(x)):
        value += alpha * (x[i] - value)
        out[i] = value
    return out


def ema(x: FloatArray, n: int) -> FloatArray:
    return smooth(x, 2 / (n + 1), n)


def smma(x: FloatArray, n: int) -> FloatArray:
    """Wilder's smoothing."""
    return smooth(x, 1 / n, n)


def rolling(x: FloatArray, n: int, function: Callable[..., Any]) -> FloatArray:
    out = empty(len(x))
    if len(x) >= n:
        windows = np.lib.stride_tricks.sliding_window_view(x, n)
        out[n - 1 :] = function(windows, axis=1)
    return out


def first_known(x: FloatArray) -> int:
    known = np.flatnonzero(~np.isnan(x))
    return int(known[0]) if len(known) else len(x)


def ago(x: FloatArray, n: int) -> FloatArray:
    """The value n bars earlier."""
    return np.concatenate([empty(min(n, len(x))), x[:-n]]) if n else x


def typical(bars: Bars) -> FloatArray:
    return (bars.high + bars.low + bars.close) / 3


def median(bars: Bars) -> FloatArray:
    return (bars.high + bars.low) / 2


def true_range(bars: Bars) -> FloatArray:
    before = np.insert(bars.close[:-1], 0, bars.close[:1])
    return np.maximum(bars.high, before) - np.minimum(bars.low, before)


def volume(bars: Bars) -> FloatArray:
    return np.zeros(len(bars)) if bars.volume is None else bars.volume
