"""One mind: the AI weighs the evidence and decides, the code keeps it within the settings."""

from __future__ import annotations

import json
import time
from collections.abc import Callable
from typing import Any

import pytest

from fxwright.ai import Problem
from fxwright.brain.core import Brain
from fxwright.brain.mind import Mind, Verdict
from fxwright.brokers.sim import SimBroker
from fxwright.config import Config
from fxwright.domain import Position
from fxwright.engine import Engine
from fxwright.intent import STRATEGY, Intent, mandate, record, to_signal
from fxwright.risk import RiskGuard
from fxwright.store import Store
from fxwright.synthetic import EURUSD, synthetic_market


class Thinker:
    """Answers with a verdict made from the evidence it was given."""

    def __init__(self, decide: Callable[[dict[str, Any]], Verdict]) -> None:
        self.decide, self.told, self.systems = decide, [], []  # type: ignore[var-annotated]

    def fill(self, system: str, text: str, shape: type) -> Verdict:
        facts = json.loads(text)
        self.told.append(facts)
        self.systems.append(system)
        return self.decide(facts)


def buy(facts: dict[str, Any], share: float = 1) -> Verdict:
    room = 2 * facts["usual_bar_range"]
    return Verdict(
        action="buy",
        stop=facts["ask"] - room,
        target=facts["ask"] + 2 * room,
        share=share,
        reason="All agree",
    )


def wait(_: dict[str, Any]) -> Verdict:
    return Verdict(action="wait", stop=0, target=0, share=0, reason="Unclear")


class World:
    """An engine on simulated prices that waits for every thought."""

    def __init__(self, config: Config, decide: Callable[[dict[str, Any]], Verdict]) -> None:
        self.broker = SimBroker({"EURUSD": synthetic_market(3_000)}, config.costs, 10_000)
        self.store, self.said = Store(":memory:"), []  # type: ignore[var-annotated]
        self.thinker = Thinker(decide)
        about = lambda symbol: {"world": {}, "mission": "Be patient"}  # noqa: E731
        self.mind = Mind(lambda: self.thinker, about, lambda: "RULES")  # type: ignore[arg-type,return-value]
        self.engine = Engine(
            config, self.broker, self.store, Brain(config), self.said.append, mind=self.mind
        )
        self.times = iter(self.broker.timeline()[1_000:])

    def bar(self) -> None:
        self.broker.set_time(next(self.times))
        self.engine.step()
        while self.mind.is_thinking("EURUSD") and self.mind._answers.empty():
            time.sleep(0.001)
        self.engine.step()

    def results(self) -> list[str]:
        return [row["outcome"] for row in self.store.decisions(50)][::-1]


AI = {"connections": [{"provider": "codex", "model": "x"}]}


def test_the_ai_decides_with_everything_the_bot_knows(make_config: Callable[..., Config]) -> None:
    world = World(make_config(["trend_breakout", "ai_forecast"], ai=AI), buy)
    world.bar()
    facts = world.thinker.told[0]
    assert {"trained_model", "strategies", "chart", "larger_chart", "world"} <= set(facts)
    assert {"mission", "account", "experience", "open_position"} <= set(facts)
    assert "RULES" in world.thinker.systems[0]
    (position,) = world.broker.positions()
    assert position.sl > 0
    assert world.results() == ["opened"]
    (row,) = world.store.orders("open")
    assert row["strategy"] == STRATEGY
    # Sized by the risk rules, not by the AI.
    assert row["risk_money"] <= 10_000 * 0.5 / 100 * 1.001


def test_it_keeps_or_closes_what_is_open(make_config: Callable[..., Config]) -> None:
    def decide(facts: dict[str, Any]) -> Verdict:
        if facts["open_position"] is None:
            return buy(facts)
        assert facts["open_position"]["side"] == "buy"
        done = len(facts["experience"]["lessons"]) or len(world.thinker.told) >= 3
        return Verdict(
            action="close" if done else "wait", stop=0, target=0, share=0, reason="Reason is gone"
        )

    world = World(make_config(ai=AI), decide)
    for _ in range(3):
        world.bar()
    assert world.results() == ["opened", "holding", "closed"]
    assert world.broker.positions() == []


def test_it_knows_what_the_owner_opened_by_hand(make_config: Callable[..., Config]) -> None:
    world = World(make_config(ai=AI), wait)
    by_hand = Position(7, "EURUSD", -1, 0.01, 1.1, 0.0, 0.0, 0.0, "", -5.0)
    world.broker.foreign = lambda: [by_hand]  # type: ignore[method-assign]
    world.bar()
    (told,) = world.thinker.told[0]["account"]["opened_by_owner"]
    assert (told["symbol"], told["side"], told["lots"]) == ("EURUSD", "sell", 0.01)
    assert told["stop"] is None
    # It is not the AI's own position, so it can neither keep nor close it.
    assert world.thinker.told[0]["open_position"] is None


@pytest.mark.parametrize(
    ("agent", "result"), [({"permission": "suggest"}, "proposed"), ({"permission": "look"}, "no")]
)
def test_the_owner_decides_how_far_it_goes(
    make_config: Callable[..., Config], agent: dict[str, Any], result: str
) -> None:
    world = World(make_config(ai=AI, agent=agent), buy)
    world.bar()
    assert world.results()[0].startswith(result)
    assert world.broker.positions() == []
    assert bool(world.store.get("proposal:EURUSD")) == (result == "proposed")


def test_no_trade_without_an_answer_or_with_a_senseless_one(
    make_config: Callable[..., Config],
) -> None:
    def fail(_: dict[str, Any]) -> Verdict:
        raise Problem("limit reached", "limit")

    world = World(make_config(ai=AI), fail)
    world.bar()
    world.bar()
    assert world.results() == ["no trade", "no trade"]
    assert sum("cannot decide" in text for text in world.said) == 1  # told once, not every bar
    world.thinker.decide = lambda facts: buy(facts).model_copy(update={"stop": facts["ask"] + 1})
    world.bar()
    assert world.broker.positions() == []


def test_limits_hold_for_the_ai_as_well(make_config: Callable[..., Config]) -> None:
    world = World(make_config(ai=AI), buy)
    world.bar()
    ticket = world.broker.positions()[0].ticket
    world.engine.guard.halt("test")
    world.bar()
    assert world.broker.positions() == []  # the emergency brake closes its trades too
    world.broker.settle()
    world.bar()
    assert world.results()[-1] == "blocked"
    assert ticket


def test_real_money_takes_a_yes_of_its_own(make_config: Callable[..., Config]) -> None:
    store, live = Store(":memory:"), {"mode": "live", "accept_live_risk": True}
    assert mandate(make_config(), store).may == "act"
    assert mandate(make_config(**live), store).may == "ask"
    yes = make_config(**live, agent={"accept_live_risk": True})
    assert mandate(yes, store) == ("act", "")

    class Poor(Store):
        def recent_r(self, *args: Any) -> list[float]:
            return [-1.0, -0.5] * 15

    assert mandate(yes, Poor(":memory:")).may == "ask"
    assert record(Poor(":memory:"))["failing"]


def test_a_senseless_trade_gets_a_reason(make_config: Callable[..., Config]) -> None:
    broker = SimBroker({"EURUSD": synthetic_market(500)}, make_config().costs, 1_000)
    broker.set_time(broker.timeline()[400])
    tick = broker.tick("EURUSD")
    assert tick is not None

    def judge(stop: float, target: float) -> Any:
        return to_signal(Intent("EURUSD", 1, stop, target), tick, EURUSD, 0.15)

    assert "wrong side" in judge(tick.ask + 0.01, 0)
    assert "half as far" in judge(tick.ask - 0.01, tick.ask + 0.001)
    assert "too close" in judge(tick.ask - 0.00005, 0)
    assert judge(tick.ask - 0.01, 0).target_distance == 0


def test_two_processes_never_pass_the_limit_together(make_config: Callable[..., Config]) -> None:
    """The limits are asked again after thinking, in the same moment as the order is claimed."""
    world = World(make_config(ai=AI, risk={"max_open_positions": 1}), wait)

    def meanwhile(facts: dict[str, Any]) -> Verdict:
        world.asked = True  # type: ignore[attr-defined]
        return buy(facts)

    world.thinker.decide = meanwhile
    original = world.engine.executor.open

    def slow(*args: Any) -> str:
        world.store.set("halt", "another process hit the brake")
        return original(*args)

    world.engine.executor.open = slow  # type: ignore[method-assign,assignment]
    world.bar()
    assert world.results() == ["blocked"]
    assert world.broker.positions() == []
    assert RiskGuard(world.engine.config.risk, world.store).halted
