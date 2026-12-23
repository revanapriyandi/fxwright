"""The decision maker also says where the price goes first in markets that nobody trades."""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import replace
from typing import Any

import pytest

from fxwright.ai import Problem
from fxwright.brain.core import Brain
from fxwright.brain.experience import Bet
from fxwright.brain.mind import Mind, Verdict, key_of
from fxwright.brokers.sim import Market, SimBroker
from fxwright.config import Config
from fxwright.domain import BrokerError
from fxwright.engine import Engine
from fxwright.store import Store
from fxwright.synthetic import synthetic_market
from fxwright.team import leans
from tests.test_team import AI, Agents, team, trade

ELSEWHERE = {"guess_elsewhere": True}


def market(symbol: str, seed: int) -> Market:
    made = synthetic_market(3_000, seed=seed)
    return Market(made.bars, replace(made.spec, name=symbol))


def eager(facts: dict[str, Any]) -> Verdict:
    """Wants to trade everywhere, and names a direction as well."""
    return trade(facts).model_copy(update={"lean": "buy", "lean_chance": 0.6})


class Desk:
    """EURUSD is traded. GBPUSD is one of the markets that the bot only learns from."""

    def __init__(self, config: Config, answer: Callable[[dict[str, Any]], Any] = eager) -> None:
        self.asked: list[str] = []

        def decider(facts: dict[str, Any]) -> Any:
            self.asked.append(facts["market"])
            return answer(facts)

        agents = Agents(decider=decider)
        markets = {"EURUSD": market("EURUSD", 1), "GBPUSD": market("GBPUSD", 2)}
        self.broker = SimBroker(markets, config.costs, 10_000)
        self.store = Store(":memory:")
        self.mind = Mind(
            lambda: agents.connect(config.team.members[0]),
            lambda symbol: {"world": {}},
            members=config.team.members,
        )
        self.engine = Engine(
            config, self.broker, self.store, Brain(config), lambda _: None, mind=self.mind
        )
        self.lead = key_of(config.team.members[0])
        self.times = iter(self.broker.timeline()[1_000:])

    def bar(self) -> None:
        self.broker.set_time(next(self.times))
        for _ in range(3):  # ask about the traded market, then about the other, then write down
            self.engine.step()
            while self.mind.is_busy and self.mind._answers.empty():
                time.sleep(0.001)
            while self.mind.is_guessing and self.mind._guesses.empty():
                time.sleep(0.001)

    def guesses(self, symbol: str) -> list[Any]:
        return [v for v in self.store.views(f"lean:{self.lead}") if v["symbol"] == symbol]


@pytest.fixture
def desk(make_config: Callable[..., Config]) -> Callable[..., Desk]:
    def make(answer: Callable[[dict[str, Any]], Any] = eager, **more: Any) -> Desk:
        return Desk(make_config(ai=AI, team=team(**{**ELSEWHERE, **more})), answer)

    return make


def test_it_guesses_where_nobody_trades(desk: Callable[..., Desk]) -> None:
    here = desk()
    for _ in range(60):
        here.bar()
    found = here.guesses("GBPUSD")
    assert sum(v["r"] is not None for v in found) > 5
    assert sum(v["r"] is None for v in found) <= 1
    assert leans(here.store, here.lead)["markets"] == 2
    # It wanted to trade there each time, and nothing of that was even considered.
    assert {row["symbol"] for row in here.store.orders("open", "closed")} == {"EURUSD"}
    assert {row["symbol"] for row in here.store.thoughts(500)} == {"EURUSD"}


def test_it_is_only_asked_when_the_last_guess_is_decided(desk: Callable[..., Desk]) -> None:
    here = desk()
    for _ in range(60):
        here.bar()
    assert here.asked.count("GBPUSD") == len(here.guesses("GBPUSD"))


def test_it_costs_nothing_unless_the_owner_wants_it(desk: Callable[..., Desk]) -> None:
    here = desk(guess_elsewhere=False)
    for _ in range(10):
        here.bar()
    assert set(here.asked) == {"EURUSD"}


def test_decisions_about_money_come_first(desk: Callable[..., Desk]) -> None:
    here = desk()
    here.broker.set_time(next(here.times))
    here.mind._thinking.add("EURUSD")  # a decision is on its way
    for _ in range(3):
        here.engine.step()
    assert here.asked == []
    here.mind._thinking.clear()
    here.bar()
    assert "GBPUSD" in here.asked


def test_a_silent_ai_is_left_alone_for_an_hour(desk: Callable[..., Desk]) -> None:
    def fail(_: dict[str, Any]) -> Any:
        raise Problem("limit reached", "limit")

    here = desk(fail)
    here.broker.set_time(next(here.times))
    for _ in range(20):
        here.engine.step()
        time.sleep(0.002)
    assert here.asked.count("GBPUSD") == 1


@pytest.mark.parametrize("trouble", [BrokerError("Terminal: Call failed"), KeyError("GBPUSD")])
def test_trouble_with_such_a_market_never_stops_the_trading(
    desk: Callable[..., Desk], monkeypatch: pytest.MonkeyPatch, trouble: Exception
) -> None:
    here = desk()
    real, tries = here.broker.bars, []

    def bars(symbol: str, timeframe: str, count: int) -> Any:
        if symbol == "GBPUSD":
            tries.append(here.broker.now())
            if len(tries) == 1:
                raise trouble
        return real(symbol, timeframe, count)

    monkeypatch.setattr(here.broker, "bars", bars)
    here.bar()
    assert set(here.asked) == {"EURUSD"}
    assert here.store.orders("open", "closed")
    assert len(tries) == 1  # left alone for an hour, and not given up
    here.bar()
    assert "GBPUSD" in here.asked


def test_an_unreachable_list_of_markets_does_not_stop_the_trading(
    desk: Callable[..., Desk], monkeypatch: pytest.MonkeyPatch
) -> None:
    here = desk()

    def symbols() -> list[str]:
        raise BrokerError("symbols_get failed")

    monkeypatch.setattr(here.broker, "symbols", symbols)
    here.bar()
    assert here.store.orders("open", "closed")


def test_markets_that_move_together_are_not_separate_proof() -> None:
    store, day = Store(":memory:"), 86_400.0

    def record(key: str, days: int) -> str:
        for i in range(100):
            bet = Bet(1, 1.0, 0.9, 1.1, (i % days) * day, 9.0)
            store.log_view(0, f"lean:{key}", key, "buy", bet, 0.6)
        for id, bet in store.open_views(key):
            # Right in everything on six of ten days, wrong in everything on the others.
            store.settle_view(id, 1.0 if (bet.opened // day) % 10 < 6 else -1.0, 9.0)
        found = leans(store, key)
        assert (found["judged"], found["right"]) == (100, 60)
        return str(found["against_guessing"])

    assert record("a hundred days", 100) == "better"
    assert record("ten days", 10) == "unclear"
