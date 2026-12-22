"""The failures that cost real money: duplicates, lost replies and crashes mid-order."""

from __future__ import annotations

import pytest

from fxwright.brokers.sim import SimBroker
from fxwright.config import CostConfig
from fxwright.domain import BrokerError, Order, SendResult, SendStatus, Signal
from fxwright.execution import Executor
from fxwright.risk import Size
from fxwright.store import Store
from fxwright.synthetic import EURUSD, synthetic_market

SIGNAL = Signal("trend_breakout", "EURUSD", 1, 0.0050, 0.0100, 10)


class FlakyBroker(SimBroker):
    """Executes orders but can lose the reply, like a dropped connection."""

    def __init__(self) -> None:
        super().__init__({"EURUSD": synthetic_market(2_000)}, CostConfig(), 1_000)
        self.set_time(self.timeline()[500])
        self.mode = "normal"
        self.sent = 0

    def send(self, order: Order) -> SendResult:
        self.sent += 1
        if self.mode == "never arrives":
            return SendResult(SendStatus.UNKNOWN, message="timeout")
        if self.mode == "requote once" and self.sent == 1:
            return SendResult(SendStatus.RETRY, message="requote")
        result = super().send(order)
        if self.mode == "reply lost":
            return SendResult(SendStatus.UNKNOWN, message="timeout")
        if self.mode == "crash after sending":
            raise BrokerError("connection dropped")
        return result


@pytest.fixture
def broker() -> FlakyBroker:
    return FlakyBroker()


def send(broker: FlakyBroker, store: Store) -> str:
    tick = broker.tick("EURUSD")
    assert tick is not None
    executor = Executor(broker, store, lambda _: None)
    return executor.open(SIGNAL, Size(0.01, 5.0), tick, EURUSD, 123, broker.now() + 9e9)


def test_the_same_signal_is_never_sent_twice_even_after_a_restart(broker: FlakyBroker) -> None:
    store = Store(":memory:")
    assert send(broker, store) == "opened"
    assert send(broker, store) == "duplicate"
    assert broker.sent == 1


@pytest.mark.parametrize("mode", ["reply lost", "crash after sending"])
def test_a_lost_reply_is_reconciled_not_resent(broker: FlakyBroker, mode: str) -> None:
    store, broker.mode = Store(":memory:"), mode
    assert send(broker, store) == "unknown"
    executor = Executor(broker, store, lambda _: None)
    assert executor.uncertain
    executor.reconcile()
    assert not executor.uncertain
    assert broker.sent == 1
    assert [row["status"] for row in store.orders("open")] == ["open"]


def test_an_order_that_never_arrived_is_given_up_only_after_waiting(broker: FlakyBroker) -> None:
    store, broker.mode = Store(":memory:"), "never arrives"
    send(broker, store)
    executor = Executor(broker, store, lambda _: None)
    executor.reconcile()
    assert executor.uncertain
    broker.set_time(int(broker.now()) + 3600)
    executor.reconcile()
    assert not executor.uncertain
    assert store.orders("failed")


def test_a_requote_is_retried_at_a_new_price(broker: FlakyBroker) -> None:
    broker.mode = "requote once"
    assert send(broker, Store(":memory:")) == "opened"
    assert broker.sent == 2


def test_results_are_recorded_when_the_broker_closes_a_position(broker: FlakyBroker) -> None:
    store = Store(":memory:")
    send(broker, store)
    broker.close_position(broker.positions()[0])
    executor = Executor(broker, store, lambda _: None)
    assert executor.reconcile() == 1
    assert store.closed_since(0)[0]["pnl"] < 0  # spread and slippage


def test_unknown_positions_are_adopted_and_unprotected_ones_closed(broker: FlakyBroker) -> None:
    SimBroker.send(broker, Order("fxw-lost", "EURUSD", 1, 0.01, sl=0.5, tp=2.0))
    SimBroker.send(broker, Order("fxw-naked", "EURUSD", 1, 0.01, sl=0.0, tp=2.0))
    store = Store(":memory:")
    Executor(broker, store, lambda _: None).reconcile()
    assert {row["tag"] for row in store.orders("open")} == {"fxw-lost", "fxw-naked"}
    assert [p.tag for p in broker.positions()] == ["fxw-lost"]
