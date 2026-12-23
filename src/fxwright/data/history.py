"""Local price archive. It only grows, so training data outlives what the broker keeps online."""

from __future__ import annotations

import csv
import logging
import sqlite3
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from fxwright.brokers.base import Broker
from fxwright.brokers.sim import Market
from fxwright.domain import TIMEFRAMES, Bars, BrokerError, FatalError

log = logging.getLogger(__name__)
_MIN_BARS = 1000


class History:
    def __init__(self, path: Path | str, source: str) -> None:
        """`source` names the broker and server: prices from different feeds never mix."""
        if path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self._source = source
        self._db = sqlite3.connect(path, isolation_level=None, timeout=30)
        self._db.execute("PRAGMA journal_mode=WAL")
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS bars (source TEXT, symbol TEXT, timeframe TEXT, "
            "time INTEGER, open REAL, high REAL, low REAL, close REAL, spread REAL, "
            "PRIMARY KEY (source, symbol, timeframe, time)) WITHOUT ROWID"
        )

    def close(self) -> None:
        self._db.close()

    def save(self, symbol: str, timeframe: str, bars: Bars) -> None:
        columns = (bars.time, bars.open, bars.high, bars.low, bars.close, bars.spread)
        rows = zip(*(c.tolist() for c in columns), strict=True)
        self._db.execute("BEGIN")
        self._db.executemany(
            "INSERT OR REPLACE INTO bars VALUES(?,?,?,?,?,?,?,?,?)",
            ((self._source, symbol, timeframe, *row) for row in rows),
        )
        self._db.execute("COMMIT")

    def load(self, symbol: str, timeframe: str, since: float = 0) -> Bars:
        rows = self._db.execute(
            "SELECT time,open,high,low,close,spread FROM bars "
            "WHERE source=? AND symbol=? AND timeframe=? AND time>=? ORDER BY time",
            (self._source, symbol, timeframe, since),
        ).fetchall()
        table = np.array(rows, dtype=float).reshape(len(rows), 6)
        return Bars(table[:, 0].astype(np.int64), *(table[:, i].copy() for i in range(1, 6)))

    def known(self, least: int) -> dict[str, list[str]]:
        """The markets with at least so many bars in the archive, by bar length."""
        rows = self._db.execute(
            "SELECT timeframe, symbol FROM bars WHERE source=? GROUP BY 1, 2 HAVING COUNT(*)>=? "
            "ORDER BY 1, 2",
            (self._source, least),
        )
        found: dict[str, list[str]] = {}
        for timeframe, symbol in rows:
            found.setdefault(timeframe, []).append(symbol)
        return found

    def update(self, broker: Broker, symbol: str, timeframe: str, years: float) -> Market:
        """Backfill `years` on first use, afterwards only fetch what is new."""
        now, seconds = broker.now(), TIMEFRAMES[timeframe]
        last = self._db.execute(
            "SELECT MAX(time) FROM bars WHERE source=? AND symbol=? AND timeframe=?",
            (self._source, symbol, timeframe),
        ).fetchone()[0]
        if last is None:
            count = int(years * 260 * 86_400 / seconds)
        else:
            count = max(int((now - last) / seconds), 0) + 10
        self.save(symbol, timeframe, _longest(broker, symbol, timeframe, count))
        bars = self.load(symbol, timeframe, now - years * 365.25 * 86_400)
        if len(bars) == 0:
            raise BrokerError(f"no history for {symbol}")
        log.info("%s %s: %d bars in the archive window", symbol, timeframe, len(bars))
        return Market(bars, broker.spec(symbol))

    def import_csv(self, symbol: str, timeframe: str, path: Path) -> int:
        """Import third-party bars. Header: time,open,high,low,close[,spread]; time in UTC."""
        rows: dict[int, list[float]] = {}
        try:
            with path.open(newline="", encoding="utf-8-sig") as file:
                for row in csv.DictReader(file):
                    raw = row["time"].strip()
                    if raw.isdigit():
                        when = int(raw)
                    else:
                        moment = datetime.fromisoformat(raw)
                        when = int(
                            (moment if moment.tzinfo else moment.replace(tzinfo=UTC)).timestamp()
                        )
                    values = [float(row[k]) for k in ("open", "high", "low", "close")]
                    o, h, low, c = values
                    if not (0 < low <= min(o, c) <= max(o, c) <= h):
                        raise ValueError(f"impossible prices at {raw}")
                    if when % TIMEFRAMES[timeframe]:
                        raise ValueError(f"{raw} is not on the {timeframe} grid")
                    rows[when] = [*values, float(row.get("spread") or 0)]
        except (KeyError, ValueError, OSError) as exc:
            raise FatalError(f"cannot import {path}: {exc!r}") from exc
        if not rows:
            raise FatalError(f"cannot import {path}: no rows")
        times = sorted(rows)
        table = np.array([rows[t] for t in times])
        self.save(
            symbol,
            timeframe,
            Bars(np.array(times, dtype=np.int64), *(table[:, i] for i in range(5))),
        )
        return len(times)


def _longest(broker: Broker, symbol: str, timeframe: str, count: int) -> Bars:
    """Brokers refuse requests beyond their own limit, so ask for less until one works."""
    while True:
        try:
            return broker.bars(symbol, timeframe, count)
        except BrokerError:
            count //= 2
            if count < _MIN_BARS:
                raise
