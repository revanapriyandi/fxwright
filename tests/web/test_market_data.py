"""Live prices, the price list, orders by hand and alerts."""

from __future__ import annotations

import http.client
import json
import sqlite3
import time
from types import SimpleNamespace as NS
from typing import Any
from urllib.parse import quote

import pytest

from fxwright.domain import SendResult, SendStatus
from fxwright.store import Store
from fxwright.synthetic import EURUSD
from fxwright.web.feed import Feed
from fxwright.web.inputs import Invalid
from fxwright.web.trading import Trading

from .conftest import Client


def test_the_server_searches_the_price_list(practice: Client) -> None:
    status, whole = practice.get("/api/markets")
    assert status == 200
    assert whole["total"] == len(whole["markets"]) > 1
    found = practice.get("/api/markets?search=gbp%20usd&limit=1")[1]
    assert [row["name"] for row in found["markets"]] == ["GBPUSD"]
    named = practice.get("/api/markets?names=EURUSD")[1]["markets"]
    assert [row["name"] for row in named] == ["EURUSD"]
    assert practice.get("/api/markets?search=nothing-like-this")[1]["total"] == 0


def test_charts_come_with_their_indicators(practice: Client) -> None:
    studies = json.dumps([{"id": "rsi", "params": {"period": 7}}])
    path = f"/api/candles?symbol=EURUSD&timeframe=H1&count=50&studies={quote(studies)}"
    status, chart = practice.get(path)
    assert status == 200
    assert len(chart["close"]) == 50
    line = chart["studies"][0]["values"][0]
    assert all(value is not None for value in line)  # warmed up before the first bar shown
    older = practice.get(
        f"/api/candles?symbol=EURUSD&timeframe=H1&count=20&end={chart['time'][0]}"
    )[1]
    assert older["time"][-1] < chart["time"][0]
    assert practice.get("/api/candles?symbol=EURUSD&timeframe=H7")[0] == 409


def test_prices_stream_with_their_delay(practice: Client) -> None:
    connection = http.client.HTTPConnection("127.0.0.1", practice.server.server_port, timeout=10)
    connection.request("GET", "/api/live?symbols=EURUSD", headers={"X-FXWright": "1"})
    answer = connection.getresponse()
    assert answer.headers["Content-Type"].startswith("text/event-stream")
    line = b""
    while not line.startswith(b"data:"):
        line = answer.readline()
    event = json.loads(line[5:])
    connection.close()
    bid, ask = event["quotes"]["EURUSD"]
    assert 0 < bid < ask
    assert event["flow"]["read"] >= 0
    assert abs(event["at"] / 1000 - time.time()) < 5


def test_alerts_fire_once(practice: Client) -> None:
    app = practice.server.app
    told: list[str] = []
    app.alerts._tell = told.append
    price = [1.1, 1.1002]
    app.feed.live = lambda symbols: {"quotes": {"EURUSD": tuple(price)}}  # type: ignore[method-assign]
    row = practice.post("/api/alerts", {"symbol": "EURUSD", "price": 1.2, "note": "top"})[1][0]
    app.alerts.look()
    assert told == []
    price[0] = 1.21
    app.alerts.look()
    app.alerts.look()
    assert told == ["EURUSD reached 1.2: top"]
    assert practice.post("/api/alerts/remove", {"id": row["id"]})[1] == []
    assert practice.post("/api/alerts", {"symbol": "NOPE", "price": 1})[0] == 422


# --- orders by hand ---
class Desk:
    def __init__(self) -> None:
        self.sent: list[Any] = []
        self.result = SendResult(SendStatus.FILLED, ticket=5, price=1.1)

    def account(self) -> dict[str, Any]:
        return {"equity": 1000.0, "is_demo": True, "currency": "USD"}

    def place(self, ticket: Any) -> SendResult:
        self.sent.append(ticket)
        return self.result


@pytest.fixture
def desk() -> Desk:
    return Desk()


@pytest.fixture
def trading(desk: Desk, make_config: Any) -> Trading:
    feed = NS(
        live=lambda symbols: {"quotes": {"EURUSD": (1.1, 1.1001)}},
        spec=lambda symbol: EURUSD,
        desk=lambda work: work(desk),
    )
    return Trading(feed, make_config)  # type: ignore[arg-type]


ORDER = {"symbol": "EURUSD", "side": 1, "volume": 0.01, "kind": "market", "sl": 1.095, "tp": 1.11}


def test_an_order_by_hand_is_sent(trading: Trading, desk: Desk) -> None:
    found = trading.check(ORDER)
    assert found["risk_money"] == pytest.approx(5.1)
    assert (found["above_cap"], desk.sent) == (False, [])
    assert trading.place(ORDER)["ticket"] == 5
    assert len(desk.sent) == 1


@pytest.mark.parametrize(
    "change",
    [
        {"sl": 0},
        {"sl": 1.2},
        {"tp": 1.0},
        {"volume": 0.015},
        {"volume": 5},  # above the cap, and nobody accepted that
        {"side": 2},
        {"kind": "limit"},
        {"symbol": None},
    ],
)
def test_careless_orders_are_refused(trading: Trading, desk: Desk, change: Any) -> None:
    with pytest.raises(Invalid):
        trading.place({**ORDER, **change})
    assert desk.sent == []


def test_a_lost_answer_is_never_called_a_success(trading: Trading, desk: Desk) -> None:
    desk.result = SendResult(SendStatus.UNKNOWN, message="timeout")
    with pytest.raises(Exception, match="Look at your positions first"):
        trading.place(ORDER)


def test_practice_has_no_account_to_trade_by_hand(practice: Client) -> None:
    assert isinstance(practice.server.app.feed, Feed)
    assert practice.get("/api/account")[0] == 409


def test_an_older_database_gets_the_new_columns(tmp_path: Any) -> None:
    file = tmp_path / "fxwright.db"
    Store(file).close()
    old = sqlite3.connect(file)
    for name in ("sl", "tp", "exit_price"):
        old.execute(f"ALTER TABLE orders DROP COLUMN {name}")
    old.commit()
    old.close()
    store = Store(file)
    assert store.orders("open") == []
    store.close()
    columns = {row[1] for row in sqlite3.connect(file).execute("PRAGMA table_info(orders)")}
    assert {"sl", "tp", "exit_price"} <= columns
