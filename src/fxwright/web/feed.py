"""Live prices for the screens, straight from the broker instead of through the bot."""

from __future__ import annotations

import logging
import threading
import time
from collections.abc import Callable
from dataclasses import asdict
from functools import partial
from typing import Any, TypeVar

import numpy as np

from fxwright.brain.market_state import atr
from fxwright.brokers import create_broker
from fxwright.brokers.base import Broker, Prices
from fxwright.brokers.mt5 import MT5Broker
from fxwright.brokers.mt5.desk import MT5Desk
from fxwright.config import Config
from fxwright.domain import CHART_TIMEFRAMES, Bars, BrokerError, FatalError, Instrument, SymbolSpec
from fxwright.indicators import INDICATORS, compute
from fxwright.risk import size_position

log = logging.getLogger(__name__)
T = TypeVar("T")
_RETRY, _RATING_AGE = 5.0, 3600.0
_RATING_BARS = 60
_EXAMPLE_EQUITY = 1000.0
_CATALOG_AGE = 1.0
MOST_CANDLES, MOST_MARKETS = 5000, 200
_WARM_UP = 300


class Feed:
    """One connection for all requests. The broker's library is not made for parallel calls."""

    def __init__(self, read_config: Callable[[], Config]) -> None:
        self._read_config = read_config
        self._guard = threading.RLock()
        self._prices: Prices | None = None
        self._broker: Broker | None = None
        self._key = ""
        self._failed: tuple[float, str] = (0.0, "")
        self._ratings: dict[str, tuple[float, dict[str, Any]]] = {}
        self._rater: threading.Thread | None = None
        self._catalog: tuple[float, list[dict[str, Any]]] = (0.0, [])

    def _use(self, work: Callable[[Prices], T]) -> T:
        with self._guard:
            prices = self._connect()
            try:
                return work(prices)
            except BrokerError:
                self.close()  # the next request connects again
                raise

    def desk(self, work: Callable[[MT5Desk], T]) -> T:
        """The whole account, for a person at the screen."""

        def on_desk(_: Prices) -> T:
            if not isinstance(self._broker, MT5Broker):
                raise FatalError("This needs MetaTrader 5. Practice trades belong to the bot.")
            return work(self._broker.desk())

        return self._use(on_desk)

    def broker(self, work: Callable[[Broker], T]) -> T:
        """The account as the strategies see it."""

        def with_broker(_: Prices) -> T:
            if not isinstance(self._broker, MT5Broker):
                raise FatalError("This needs MetaTrader 5. Practice trades belong to the bot.")
            return work(self._broker)

        return self._use(with_broker)

    def spec(self, symbol: str) -> SymbolSpec:
        return self._use(lambda prices: prices.spec(symbol))

    def _connect(self) -> Prices:
        config = self._read_config()
        key = f"{config.broker.model_dump_json()}{config.markets[0].timeframe}"
        if self._prices is not None and key == self._key:
            return self._prices
        self.close()
        when, reason = self._failed
        if key == self._key and time.monotonic() - when < _RETRY:
            raise BrokerError(reason)  # do not hammer a terminal that is closed
        self._key = key
        try:
            broker = create_broker(config)
            prices = broker.prices()
            prices.connect()
        except (BrokerError, FatalError) as exc:
            self._failed = (time.monotonic(), str(exc))
            raise
        self._prices, self._broker = prices, broker
        self._ratings.clear()
        self._catalog = (0.0, [])
        return prices

    def close(self) -> None:
        with self._guard:
            if self._prices is not None:
                self._prices.close()
            self._prices = None

    # --- answers ---
    def live(self, symbols: list[str]) -> dict[str, Any]:
        def read(prices: Prices) -> dict[str, Any]:
            funds = prices.funds()
            return {
                "quotes": prices.quotes(symbols),
                "funds": funds._asdict() if funds else None,
                "ping": prices.ping_ms(),
            }

        started = time.perf_counter()
        now = self._use(read)
        # The screen adds the time of the last leg, from here to the browser.
        flow = {"ping": now.pop("ping"), "read": (time.perf_counter() - started) * 1000}
        return now | {"flow": flow}

    def names(self) -> list[str]:
        return [row["name"] for row in self._all_markets()]

    def bars(self, symbol: str, timeframe: str, count: int) -> Bars:
        return self._use(lambda prices: prices.candles(symbol, timeframe, count))

    def candles(
        self,
        symbol: str,
        timeframe: str,
        count: int,
        end: float | None = None,
        studies: list[dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        if timeframe not in CHART_TIMEFRAMES:
            raise FatalError(f"Unknown bar length {timeframe}")
        count = max(2, min(count, MOST_CANDLES))

        def read(prices: Prices) -> dict[str, Any]:
            # Averages need bars from before the first one shown.
            extra = _WARM_UP if studies else 0
            bars, spec = prices.candles(symbol, timeframe, count + extra, end), prices.spec(symbol)
            if end is not None:  # sources may include the bar that opens at `end`
                bars = bars[: int(np.searchsorted(bars.time, end))]
            skip = max(len(bars) - count, 0)
            return {
                "symbol": symbol,
                "timeframe": timeframe,
                "seconds": CHART_TIMEFRAMES[timeframe],
                "spec": asdict(spec),
                "studies": [_study(bars, wanted, skip) for wanted in studies or []],
                **_columns(bars[skip:]),
            }

        return self._use(read)

    def _all_markets(self) -> list[dict[str, Any]]:
        """The whole price list, with the bot's opinion as far as it is known."""
        when, rows = self._catalog
        if time.monotonic() - when < _CATALOG_AGE and self._prices is not None:
            return rows
        catalog = self._use(lambda prices: prices.catalog())
        self._rate_in_background(catalog)
        rows = [asdict(i) | {"rating": self._ratings.get(i.name, (0, None))[1]} for i in catalog]
        self._catalog = (time.monotonic(), rows)
        return rows

    def markets(
        self,
        search: str = "",
        group: str = "",
        names: list[str] | None = None,
        only_good: bool = False,
        limit: int = MOST_MARKETS,
    ) -> dict[str, Any]:
        """Searched here, because some brokers offer more markets than a page can hold."""
        rows, words = self._all_markets(), search.lower().split()

        def fits(row: dict[str, Any]) -> bool:
            text = f"{row['name']} {row['description']} {row['group']}".lower()
            return (
                all(word in text for word in words)
                and group in ("", row["group"])
                and (names is None or row["name"] in names)
                and (not only_good or (row["rating"] or {}).get("verdict") == "good")
            )

        found = [row for row in rows if fits(row)]
        # A name that begins with the word comes before one that only mentions it.
        found.sort(key=lambda row: not row["name"].lower().startswith(search.lower()))
        return {
            "timeframes": self._use(lambda prices: prices.timeframes()),
            "groups": sorted({row["group"] for row in rows if row["group"]}),
            "total": len(found),
            "markets": found[:limit],
        }

    # --- the bot's opinion ---
    def _rate_in_background(self, catalog: list[Instrument]) -> None:
        now = time.monotonic()
        due = [
            i.name
            for i in catalog
            if i.tradable
            and i.bid > 0
            and (i.name not in self._ratings or now - self._ratings[i.name][0] > _RATING_AGE)
        ]
        if due and (self._rater is None or not self._rater.is_alive()):
            self._rater = threading.Thread(target=self._rate, args=(due,), daemon=True)
            self._rater.start()

    def _rate(self, names: list[str]) -> None:
        for name in names:
            try:
                rating = self._use(partial(self._opinion, name=name))
            except (BrokerError, FatalError) as exc:
                log.debug("No rating for %s: %s", name, exc)
                continue
            self._ratings[name] = (time.monotonic(), rating)
            time.sleep(0.01)  # let live quotes pass in between

    def _opinion(self, prices: Prices, name: str) -> dict[str, Any]:
        """Measured with the rules the bot trades by: what the spread costs, and the lot size."""
        config = self._read_config()
        bars = prices.candles(name, config.markets[0].timeframe, _RATING_BARS)
        quote, funds = prices.quotes([name]).get(name), prices.funds()
        if quote is None or len(bars) < _RATING_BARS:
            return {"verdict": "unknown", "cost": None, "volume": None}
        stop = 2 * atr(bars, 14)
        cost = (quote[1] - quote[0]) / stop if stop > 0 else float("inf")
        equity = funds.equity if funds else _EXAMPLE_EQUITY
        size = size_position(prices.spec(name), equity, stop, 1.0, config.risk)
        if not size.volume:
            verdict = "too_big"
        elif cost > config.brain.max_spread_to_stop:
            verdict = "costly"
        else:
            verdict = "good" if cost <= config.brain.max_spread_to_stop / 3 else "fair"
        return {"verdict": verdict, "cost": cost * 100, "volume": size.volume}


def _study(bars: Bars, wanted: dict[str, Any], skip: int) -> dict[str, Any]:
    id, params = str(wanted.get("id")), wanted.get("params")
    if id not in INDICATORS or not isinstance(params, dict | None):
        raise FatalError(f"Unknown indicator {id}")
    lines = compute(id, bars, params)
    return {"id": id, "values": [line[skip:].tolist() for line in lines]}


def _columns(bars: Bars) -> dict[str, list[float]]:
    return {
        "time": bars.time.tolist(),
        "open": bars.open.tolist(),
        "high": bars.high.tolist(),
        "low": bars.low.tolist(),
        "close": bars.close.tolist(),
        "volume": [] if bars.volume is None else bars.volume.tolist(),
    }
