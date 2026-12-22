"""The MT5 adapter against a stand-in for the MetaTrader5 module."""

from __future__ import annotations

from datetime import UTC, datetime
from types import SimpleNamespace as NS
from typing import Any

import numpy as np
import pytest

from fxwright.brokers.mt5 import MT5Broker
from fxwright.config import BrokerConfig
from fxwright.domain import BrokerError, FatalError, Order, SendStatus


def epoch(month: int, day: int, hour: int) -> int:
    return int(datetime(2026, month, day, hour, tzinfo=UTC).timestamp())


class FakeMT5:
    TIMEFRAME_H1, TRADE_ACTION_DEAL, ORDER_TYPE_BUY, ORDER_TYPE_SELL = 16385, 1, 0, 1
    ORDER_TIME_GTC, ORDER_FILLING_FOK, ORDER_FILLING_IOC, ORDER_FILLING_RETURN = 0, 0, 1, 2

    def __init__(self) -> None:
        self.filling, self.connects, self.algo = 2, True, True
        self.retcode: int | None = 10009
        self.requests: list[dict[str, Any]] = []
        self.deals: list[NS] = []

    def initialize(self, *args: Any, **kwargs: Any) -> bool:
        return self.connects

    def last_error(self) -> tuple[int, str]:
        return (-1, "fail")

    def account_info(self) -> NS:
        return NS(
            login=1,
            balance=100,
            equity=99,
            margin_free=90,
            currency="USD",
            trade_mode=0,
            trade_allowed=True,
            trade_expert=True,
            server="Broker-Demo",
        )

    def terminal_info(self) -> NS:
        return NS(trade_allowed=self.algo, tradeapi_disabled=False, ping_last=6700)

    def symbol_info(self, name: str) -> NS | None:
        if name != "EURUSD":
            return None
        return NS(
            visible=True,
            point=0.00001,
            trade_tick_size=0.00001,
            trade_tick_value=1.0,
            trade_tick_value_loss=1.01,
            volume_min=0.01,
            volume_step=0.01,
            volume_max=50,
            trade_stops_level=10,
            trade_freeze_level=0,
            filling_mode=self.filling,
        )

    def symbol_info_tick(self, name: str) -> NS:
        return NS(time=epoch(7, 1, 15), bid=1.1, ask=1.1001)

    def copy_rates_from_pos(self, name: str, frame: int, start: int, count: int) -> Any:
        assert start == 1  # bar 0 is still forming
        kinds = [("time", "i8"), *((k, "f8") for k in ("open", "high", "low", "close"))]
        rows = [(epoch(1, 6, 14), 1, 1, 1, 1, 12), (epoch(7, 1, 15), 1, 1, 1, 1, 12)]
        return np.array(rows, dtype=[*kinds, ("spread", "i4")])

    def positions_get(self) -> list[NS]:
        return []

    def order_check(self, request: dict[str, Any]) -> NS:
        return NS(retcode=0, comment="Done")

    def order_send(self, request: dict[str, Any]) -> NS | None:
        self.requests.append(request)
        if self.retcode is None:
            return None
        return NS(retcode=self.retcode, comment="", order=77, price=1.1002)

    def history_deals_get(self, *args: Any, position: int | None = None) -> list[NS]:
        return [d for d in self.deals if position is None or d.position_id == position]


@pytest.fixture
def fake(monkeypatch: pytest.MonkeyPatch) -> FakeMT5:
    monkeypatch.delenv("FXWRIGHT_MT5_LOGIN", raising=False)
    return FakeMT5()


def adapter(fake: FakeMT5) -> MT5Broker:
    broker = MT5Broker(BrokerConfig(), fake)
    broker.connect()
    return broker


def test_positions_of_the_owner_are_known_but_kept_apart(
    fake: FakeMT5, monkeypatch: pytest.MonkeyPatch
) -> None:
    row = dict(symbol="EURUSD", type=1, volume=0.01, price_open=1.1, time=epoch(7, 1, 15))
    row |= dict(sl=0.0, tp=0.0, comment="", profit=-1.0, swap=-0.5)
    rows = [NS(ticket=1, magic=BrokerConfig().magic, **row), NS(ticket=2, magic=0, **row)]
    monkeypatch.setattr(fake, "positions_get", lambda: rows)
    broker = adapter(fake)
    assert [p.ticket for p in broker.positions()] == [1]
    assert [(p.ticket, p.profit) for p in broker.foreign()] == [(2, -1.5)]


def test_the_ledger_explains_every_change_of_the_balance(fake: FakeMT5) -> None:
    def deal(ticket: int, type_: int, entry: int, profit: float, **more: float) -> NS:
        costs = {"commission": 0.0, "swap": 0.0, "fee": 0.0} | more
        what = dict(symbol="EURUSD", price=1.1, volume=0.01, magic=0, comment="")
        when = epoch(7, 1, 15) + ticket
        ids = dict(ticket=ticket, position_id=9 if type_ < 2 else 0)
        return NS(type=type_, entry=entry, profit=profit, time=when, **ids, **what, **costs)

    fake.deals = [
        deal(1, 2, 0, 500.0),  # deposit
        deal(2, 3, 0, 50.0),  # credit: part of the equity, not of the balance
        deal(3, 0, 0, 0.0, commission=-0.5),
        deal(4, 1, 1, 8.0, swap=-1.0, commission=-0.5),
    ]
    history = adapter(fake).desk().history(30)
    assert [row["ticket"] for row in history["ledger"]] == [4, 3, 1]
    total = sum(row["result"] + row["swap"] + row["costs"] for row in history["ledger"])
    assert total == pytest.approx(506.0)
    assert history["trades"][0]["pnl"] == pytest.approx(6.0)


ORDER = Order("fxw-abc", "EURUSD", -1, 0.02, sl=1.11, tp=1.09)


def test_server_time_becomes_utc_in_winter_and_summer(fake: FakeMT5) -> None:
    # New York + 7 is UTC+2 in January and UTC+3 in July.
    bars = adapter(fake).bars("EURUSD", "H1", 2)
    assert bars.time.tolist() == [epoch(1, 6, 12), epoch(7, 1, 12)]
    assert bars.spread[0] == pytest.approx(0.00012)
    tick = adapter(fake).tick("EURUSD")
    assert tick is not None
    assert tick.time == epoch(7, 1, 12)


@pytest.mark.parametrize(("modes", "expected"), [(1, 0), (2, 1), (3, 1), (0, 2)])
def test_filling_mode_follows_the_symbol(fake: FakeMT5, modes: int, expected: int) -> None:
    fake.filling = modes
    adapter(fake).send(ORDER)
    assert fake.requests[0]["type_filling"] == expected


def test_orders_carry_protection_and_identity(fake: FakeMT5) -> None:
    result = adapter(fake).send(ORDER)
    request = fake.requests[0]
    assert (result.status, result.ticket, result.price) == (SendStatus.FILLED, 77, 1.1002)
    assert (request["sl"], request["tp"], request["comment"]) == (1.11, 1.09, "fxw-abc")
    assert (request["type"], request["price"], request["magic"]) == (1, 1.1, 770077)


@pytest.mark.parametrize(
    ("retcode", "status"),
    [
        (10009, SendStatus.FILLED),
        (10010, SendStatus.FILLED),
        (10004, SendStatus.RETRY),
        (10019, SendStatus.REJECTED),
        (10012, SendStatus.UNKNOWN),  # timeout
        (10031, SendStatus.UNKNOWN),  # no connection
        (99999, SendStatus.UNKNOWN),  # anything new is treated as dangerous
        (None, SendStatus.UNKNOWN),
    ],
)
def test_ambiguous_replies_are_never_called_rejections(
    fake: FakeMT5, retcode: int | None, status: SendStatus
) -> None:
    fake.retcode = retcode
    assert adapter(fake).send(ORDER).status is status


def deal(**fields: Any) -> NS:
    base = {"ticket": 1, "position_id": 77, "entry": 0, "volume": 0.02, "profit": 0.0, "type": 0}
    extra = {"commission": -0.1, "swap": 0.0, "fee": 0.0, "time": 0, "magic": 770077, "price": 1.1}
    return NS(**{**base, **extra, "comment": "", **fields})


def test_result_includes_costs_and_waits_for_the_full_close(fake: FakeMT5) -> None:
    broker = adapter(fake)
    fake.deals = [deal(comment="fxw-abc"), deal(entry=1, volume=0.01, profit=5)]
    assert broker.closed_trade(77) is None
    fake.deals.append(deal(entry=1, volume=0.01, profit=-2, swap=-0.2))
    trade = broker.closed_trade(77)
    assert trade is not None
    assert trade.pnl == pytest.approx(3 - 0.3 - 0.2)
    assert broker.find_ticket("fxw-abc", 86_400) == 77
    assert broker.find_ticket("fxw-zzz", 86_400) is None


def test_deposits_are_reported_by_ticket(fake: FakeMT5) -> None:
    fake.deals = [deal(ticket=5, type=2, profit=100.0), deal(ticket=6, profit=9.0)]
    assert adapter(fake).cash_flows(86_400) == {5: 100.0}


def test_connection_problems_are_told_apart(fake: FakeMT5, monkeypatch: pytest.MonkeyPatch) -> None:
    with pytest.raises(FatalError, match="does not exist"):
        adapter(fake).spec("NOPE")
    monkeypatch.setenv("FXWRIGHT_MT5_LOGIN", "2")
    monkeypatch.setenv("FXWRIGHT_MT5_PASSWORD", "x")
    with pytest.raises(FatalError, match="different account"):
        MT5Broker(BrokerConfig(server="Demo"), fake).connect()
    fake.connects = False
    with pytest.raises(BrokerError):
        MT5Broker(BrokerConfig(server="Demo"), fake).connect()


def test_the_account_tells_whether_robots_may_trade(fake: FakeMT5) -> None:
    account = adapter(fake).account()
    assert (account.can_trade, account.ping_ms, account.server) == (True, 6.7, "Broker-Demo")
    fake.algo = False
    assert not adapter(fake).account().can_trade
