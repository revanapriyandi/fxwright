"""Price alerts. They work while the interface is running, with or without an open page."""

from __future__ import annotations

import json
import logging
import threading
import time
import uuid
from collections.abc import Callable
from pathlib import Path
from typing import Any

from fxwright.domain import BrokerError, FatalError
from fxwright.files import read, write
from fxwright.web.feed import Feed
from fxwright.web.inputs import number, problem

log = logging.getLogger(__name__)
_LOOK_EVERY, _MOST = 1.0, 200


class Alerts:
    def __init__(self, feed: Feed, path: Callable[[], Path], tell: Callable[[str], object]) -> None:
        self._feed, self._path, self._tell = feed, path, tell
        self._guard = threading.Lock()

    def all(self) -> list[dict[str, Any]]:
        try:
            rows: list[dict[str, Any]] = json.loads(read(self._path()))
        except (OSError, ValueError):
            return []
        return rows

    def _save(self, rows: list[dict[str, Any]]) -> None:
        write(self._path(), json.dumps(rows))

    def add(self, body: dict[str, Any]) -> list[dict[str, Any]]:
        symbol, price = str(body.get("symbol", "")), number(body, "price")
        quote = self._feed.live([symbol])["quotes"].get(symbol)
        if quote is None or price <= 0:
            raise problem("symbol", "this market has no price right now")
        row = {
            "id": uuid.uuid4().hex,
            "symbol": symbol,
            "price": price,
            "side": 1 if price > quote[0] else -1,  # from which side the price has to come
            "note": str(body.get("note", ""))[:200],
            "created": time.time(),
            "fired": None,
        }
        with self._guard:
            self._save([row, *self.all()][:_MOST])
        return self.all()

    def remove(self, body: dict[str, Any]) -> list[dict[str, Any]]:
        with self._guard:
            self._save([row for row in self.all() if row["id"] != body.get("id")])
        return self.all()

    def look(self) -> None:
        """Fire every alert whose price has been reached."""
        waiting = [row for row in self.all() if not row["fired"]]
        if not waiting:
            return
        quotes = self._feed.live(sorted({row["symbol"] for row in waiting}))["quotes"]
        hit = {
            row["id"]
            for row in waiting
            if row["symbol"] in quotes
            and row["side"] * (quotes[row["symbol"]][0] - row["price"]) >= 0
        }
        if not hit:
            return
        with self._guard:
            rows = self.all()
            for row in rows:
                if row["id"] in hit:
                    row["fired"] = time.time()
            self._save(rows)
        for row in waiting:
            if row["id"] in hit:
                note = f": {row['note']}" if row["note"] else ""
                self._tell(f"{row['symbol']} reached {row['price']:g}{note}")

    def watch(self) -> None:
        while True:
            try:
                self.look()
            except (BrokerError, FatalError) as exc:
                log.debug("Alerts are waiting for prices: %s", exc)
            except Exception:
                log.exception("Looking at the alerts failed")
            time.sleep(_LOOK_EVERY)
