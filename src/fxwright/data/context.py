"""Global context: fear, policy uncertainty and US interest rates, from FRED (no key needed).

Training must only see what was public at the time, so every value carries the moment it became
usable. Live trading applies the same delay; otherwise it would run on inputs it never learned.
"""

from __future__ import annotations

import csv
import io
import json
import logging
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from fxwright.data.web import fetch
from fxwright.domain import FloatArray, IntArray
from fxwright.files import read, write

log = logging.getLogger(__name__)

SERIES = {
    "vix": "VIXCLS",  # expected US equity volatility, the usual fear gauge
    "uncertainty": "USEPUINDXD",  # daily news-based economic policy uncertainty
    "us2y": "DGS2",
    "us10y": "DGS10",
}
# DIRECTIONAL features are multiplied by the trade's side, LEVELS are not.
CONTEXT_DIRECTIONAL = ("vix_change", "us2y_change")
CONTEXT_LEVELS = ("vix", "uncertainty", "curve")
_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={}&cosd=2005-01-01"
_STALE = 10 * 86_400
_DAY = np.timedelta64(1, "D")
_REFRESH, _RETRY = 12 * 3600, 3600


@dataclass(frozen=True, slots=True)
class ContextTable:
    """Daily features with the epoch second from which each row may be used."""

    usable: IntArray
    values: FloatArray  # columns: CONTEXT_DIRECTIONAL + CONTEXT_LEVELS
    vix: FloatArray

    def at(self, times: IntArray) -> FloatArray:
        """Rows as known at `times`; NaN when missing or stale (the model tolerates NaN)."""
        out = np.full((len(times), self.values.shape[1]), np.nan)
        row = np.searchsorted(self.usable, times, side="right") - 1
        ok = row >= 0
        ok[ok] = times[ok] - self.usable[row[ok]] <= _STALE
        out[ok] = self.values[row[ok]]
        return out

    def vix_at(self, now: float) -> float | None:
        row = int(np.searchsorted(self.usable, now, side="right")) - 1
        if row < 0 or now - self.usable[row] > _STALE or np.isnan(self.vix[row]):
            return None
        return float(self.vix[row])


def empty_table() -> ContextTable:
    width = len(CONTEXT_DIRECTIONAL) + len(CONTEXT_LEVELS)
    return ContextTable(np.empty(0, np.int64), np.empty((0, width)), np.empty(0))


def build_table(series: dict[str, dict[str, float]]) -> ContextTable:
    days = sorted({day for values in series.values() for day in values})
    if not days:
        return empty_table()
    grid = np.arange(np.datetime64(days[0]), np.datetime64(days[-1]) + _DAY)
    grid = grid[np.is_busday(grid)]

    def column(name: str) -> FloatArray:
        known = sorted(series.get(name, {}).items())
        if not known:
            return np.full(len(grid), np.nan)
        dates = np.array([d for d, _ in known], dtype="datetime64[D]")
        row = np.searchsorted(dates, grid, side="right") - 1
        filled = np.array([v for _, v in known])[np.maximum(row, 0)]
        age = (grid - dates[np.maximum(row, 0)]).astype(int)
        return np.where((row >= 0) & (age <= 7), filled, np.nan)

    def change(x: FloatArray, n: int) -> FloatArray:
        return np.concatenate([np.full(min(n, len(x)), np.nan), x[n:] - x[:-n]])

    vix, us2y, us10y = column("vix"), column("us2y"), column("us10y")
    log_vix = np.log(vix)
    noise = column("uncertainty")
    padded = np.concatenate([np.full(4, np.nan), noise])
    smooth = np.lib.stride_tricks.sliding_window_view(padded, 5).mean(axis=1)
    values = np.column_stack(
        [change(log_vix, 5), change(us2y, 20), log_vix, np.log(smooth), us10y - us2y]
    )
    # Published during the next business day; usable once that day is over.
    published = np.busday_offset(grid, 1, roll="forward") + _DAY
    usable = published.astype("datetime64[s]").astype(np.int64)
    return ContextTable(usable, values, vix)


class GlobalContext:
    def __init__(self, cache: Path, download: Callable[[str], bytes] = fetch) -> None:
        self._cache, self._download = cache, download
        self._series: dict[str, dict[str, float]] = {}
        self._next = 0.0
        if cache.exists():
            self._series = json.loads(read(cache))
        self.table = build_table(self._series)

    def refresh(self, now: float) -> None:
        if now < self._next:
            return
        failed = False
        for name, code in SERIES.items():
            try:
                text = self._download(_URL.format(code)).decode()
                rows = list(csv.reader(io.StringIO(text)))[1:]
                values = {day: float(v) for day, v in rows if v not in ("", ".")}
                if not values:
                    raise ValueError("empty series")
                self._series[name] = values
            except Exception as exc:  # external source: keep the cached copy
                failed = True
                log.warning("Context series %s failed: %s", name, exc)
                break  # the others come from the same place, and trading is waiting
        self._next = now + (_RETRY if failed else _REFRESH)
        self.table = build_table(self._series)
        write(self._cache, json.dumps(self._series))
