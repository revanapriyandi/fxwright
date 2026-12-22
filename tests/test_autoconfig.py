"""Settings that follow from the account, and the test order, against the simulator."""

from __future__ import annotations

import time
from dataclasses import replace
from typing import Any

import pytest

from fxwright import autoconfig, trial
from fxwright.brokers.sim import Market, SimBroker
from fxwright.config import Config, CostConfig, MarketConfig
from fxwright.domain import Account, FatalError, Order, SendResult, SendStatus
from fxwright.synthetic import synthetic_market

CONFIG = Config(markets=[MarketConfig(symbol="EURUSD.m", strategies=["trend_breakout"])])


class Broker(SimBroker):
    """The simulator, with the names and moods of a real broker."""

    names = ("XAUUSD.m", "GBPUSD.m", "EURUSD.micro", "EURUSD.m")

    def __init__(self, equity: float = 5000, **account: Any) -> None:
        market = synthetic_market(500)
        markets = {n: Market(market.bars, replace(market.spec, name=n)) for n in self.names}
        super().__init__(markets, CostConfig(), equity)
        self.set_time(self.timeline()[-1])
        self._account = account
        self.answers: list[SendResult] = []

    def symbols(self) -> list[str]:
        return list(self.names)

    def account(self) -> Account:
        return replace(super().account(), **self._account)

    def send(self, order: Order) -> SendResult:
        return self.answers.pop(0) if self.answers else super().send(order)


def test_markets_get_the_names_of_the_broker() -> None:
    assert autoconfig.broker_name(["EURUSD.micro", "EURUSD.m"], "EURUSD") == "EURUSD.m"
    found = autoconfig.propose(CONFIG, Broker())
    assert (found["markets"], found["profile"]) == (["EURUSD.m", "GBPUSD.m"], "conservative")


def test_a_small_account_gets_a_risk_level_that_can_trade() -> None:
    assert autoconfig.propose(CONFIG, Broker(150))["profile"] != "conservative"
    assert autoconfig.propose(CONFIG, Broker(1))["markets"] == []


def test_the_test_order_opens_and_closes() -> None:
    broker = Broker()
    checks = trial.run(CONFIG, broker)
    assert [check.ok for check in checks] == [True, True, True]
    assert broker.positions() == []


def test_the_test_order_never_touches_real_money() -> None:
    broker = Broker(is_demo=False)
    with pytest.raises(FatalError, match="demo"):
        trial.run(CONFIG, broker)
    assert not broker.positions()


def test_the_test_order_explains_a_refusal(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(time, "sleep", lambda _: None)
    blocked = trial.run(CONFIG, Broker(can_trade=False))
    assert [check.ok for check in blocked] == [False]
    broker = Broker()
    broker.answers = [SendResult(SendStatus.REJECTED, message="no money")]
    assert "no money" in trial.run(CONFIG, broker)[0].text


def test_an_unknown_outcome_is_looked_up_and_never_sent_twice() -> None:
    broker = Broker()
    broker.answers = [SendResult(SendStatus.UNKNOWN, message="lost")] * 2
    assert "lost" in trial.run(CONFIG, broker)[0].text
    assert len(broker.answers) == 1
