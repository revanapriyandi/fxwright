"""Which currencies rise and fall now, and which markets are the same bet."""

from __future__ import annotations

import math
import time
from collections.abc import Mapping
from itertools import combinations
from typing import Any

import numpy as np

from fxwright.brokers.base import names_at
from fxwright.config import Config
from fxwright.config.schema import FOREX
from fxwright.domain import Bars, BrokerError, FatalError
from fxwright.web.feed import Feed

_PERIODS = {"day": 1, "week": 5, "month": 21}  # trading days
_DAYS, _LEAST, _MOST_MARKETS = 65, 30, 8
_FRESH = 60.0


def currencies(changes: Mapping[str, float]) -> dict[str, float]:
    """How much each currency moved against all others, from the pairs that are there.

    A pair only tells the difference of two currencies. The values that explain all pairs best, with
    a sum of zero, do not depend on which pairs a broker happens to offer.
    """
    names = sorted({part for pair in changes for part in (pair[:3], pair[3:6])})
    rows = np.zeros((len(changes) + 1, len(names)))
    for i, pair in enumerate(changes):
        rows[i, names.index(pair[:3])], rows[i, names.index(pair[3:6])] = 1, -1
    rows[-1] = 1  # they add up to zero
    values = np.linalg.lstsq(rows, np.array([*changes.values(), 0.0]), rcond=None)[0]
    found = dict(zip(names, values.tolist(), strict=True))
    return dict(sorted(found.items(), key=lambda item: -item[1]))


def together(returns: Mapping[str, Mapping[int, float]]) -> list[dict[str, Any]]:
    """The correlation of daily changes for each two markets, the strongest first."""
    found = []
    for a, b in combinations(returns, 2):
        days = sorted(set(returns[a]) & set(returns[b]))
        if len(days) < _LEAST:
            continue
        pair = np.array([[returns[name][day] for day in days] for name in (a, b)])
        if pair.std(axis=1).min() > 0:
            found.append({"a": a, "b": b, "together": float(np.corrcoef(pair)[0, 1])})
    return sorted(found, key=lambda row: -abs(row["together"]))


def _returns(bars: Bars) -> dict[int, float]:
    days = (bars.time[1:] // 86_400).tolist()
    return dict(zip(days, np.diff(np.log(bars.close)).tolist(), strict=True))


class Strength:
    def __init__(self, feed: Feed) -> None:
        self._feed = feed
        self._kept: tuple[float, str, dict[str, Any]] = (0.0, "", {})

    def _days(self, symbol: str) -> Bars | None:
        try:
            bars = self._feed.bars(symbol, "D1", _DAYS)
        except (BrokerError, FatalError):
            return None  # one market less
        return bars if len(bars) > 1 else None

    def now(self, config: Config) -> dict[str, Any]:
        mine = [m.symbol for m in config.markets][:_MOST_MARKETS]
        when, key, kept = self._kept
        if time.monotonic() - when < _FRESH and key == ",".join(mine):
            return kept
        pairs = {}
        for symbol in names_at(self._feed.names(), FOREX, set()):
            if bars := self._days(symbol):
                pairs[symbol[:6]] = bars.close
        if not pairs:
            raise FatalError("The broker sends no daily prices of currency pairs.")
        found: dict[str, dict[str, float]] = {}
        for period, back in _PERIODS.items():
            moved = {n: math.log(c[-1] / c[-1 - back]) for n, c in pairs.items() if len(c) > back}
            for currency, value in currencies(moved).items() if moved else ():
                found.setdefault(currency, {})[period] = value * 100
        returns = {name: _returns(bars) for name in mine if (bars := self._days(name))}
        answer = {
            "time": time.time(),
            "pairs": len(pairs),
            "currencies": [{"currency": name, **values} for name, values in found.items()],
            "together": together(returns),
            "markets": mine,
        }
        self._kept = (time.monotonic(), ",".join(mine), answer)
        return answer
