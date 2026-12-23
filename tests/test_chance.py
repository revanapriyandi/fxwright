"""Only trades that are worth more than they cost, judged by what the words of the AI were worth."""

from __future__ import annotations

import sqlite3
from collections.abc import Callable
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest

from fxwright.brain.again import Rules, compare, rerun
from fxwright.brain.chance import (
    CAUTION,
    Claim,
    corrected,
    expected,
    running_cost,
    separate,
    trust,
    unaided,
)
from fxwright.brain.core import StrategyModel
from fxwright.brain.experience import Bet
from fxwright.brain.mind import Verdict, key_of
from fxwright.cli.main import main
from fxwright.config import Config, CostConfig
from fxwright.domain import Position, Signal
from fxwright.risk import currency_room
from fxwright.store import Store
from fxwright.synthetic import EURUSD
from tests.test_team import AI, Agents, World, team, trade

DAY = 86_400.0
DEMO, LIVE = CAUTION["demo"], CAUTION["live"]


def claims(count: int, won: float, chance: float = 0.6, reward: float = 2.0) -> list[Claim]:
    """One a day, of which the share `won` reached the target, spread evenly."""
    found = []
    for i in range(count):
        is_won = int((i + 1) * won) > int(i * won)
        r = reward if is_won else -1.0
        found.append(Claim("EURUSD", i * DAY, i * DAY + 3600, chance, reward, r))
    return found


# --- the record corrects the words ---
def test_the_record_decides_how_much_words_count() -> None:
    assert trust([], DEMO) == 0.5
    assert trust([], LIVE) == 0.0
    assert trust(claims(200, won=0.6), DEMO) > 0.9  # what it names comes true
    assert trust(claims(200, won=1 / 3), DEMO) < 0.1  # no better than chance
    assert trust(claims(200, won=0.1), DEMO) == 0.0  # never the opposite of what it says


def test_real_money_asks_for_proof_instead_of_a_lucky_start() -> None:
    lucky = claims(8, won=0.5)
    assert trust(lucky, DEMO) > 0.3
    assert trust(lucky, LIVE) == 0.0
    assert trust(claims(100, won=0.6), LIVE) > 0.5


def test_a_confident_ai_with_a_bad_record_cannot_trade() -> None:
    believed = corrected(0.9, 2.0, trust(claims(100, won=0.3, chance=0.9), DEMO))
    assert expected(believed, 2.0, cost=0.05) < 0
    good = corrected(0.6, 2.0, trust(claims(100, won=0.6), LIVE))
    assert expected(good, 2.0, cost=0.05) > 0


def test_nothing_known_is_worth_exactly_its_cost() -> None:
    for reward in (0.5, 1.0, 3.0):
        assert expected(unaided(reward), reward, cost=0.07) == pytest.approx(-0.07)


def test_the_same_idea_again_and_again_counts_once() -> None:
    often = [Claim("EURUSD", i * 600.0, DAY, 0.6, 2.0, 2.0) for i in range(100)]
    assert len(separate(often)) == 1
    other = [claim._replace(symbol="GBPUSD") for claim in often]
    assert len(separate(often + other)) == 2


def test_costs_beside_the_spread() -> None:
    signal = Signal("ai_agent", "EURUSD", 1, 0.0010, 0.0020, 0)
    costs = CostConfig(slippage_ticks=5, commission_per_lot=10)
    assert running_cost(signal, EURUSD, costs) == pytest.approx(0.1 + 0.1)
    charged = replace(EURUSD, swap_long=-20.0)
    assert running_cost(signal, charged, costs) == pytest.approx(0.1 + 0.3)


def test_models_that_answer_in_percent_are_understood() -> None:
    def named(chance: float) -> float:
        return Verdict(action="buy", stop=1, target=2, share=1, reason="x", chance=chance).chance

    assert [named(x) for x in (0.6, 60, 1, -3, 400)] == [0.6, 0.6, 1.0, 0.0, 1.0]


# --- in the engine ---
def says(chance: float) -> Callable[[dict[str, Any]], Verdict]:
    return lambda facts: trade(facts).model_copy(update={"chance": chance})


@pytest.mark.parametrize(
    ("chance", "result"), [(0.8, "opened"), (0.34, "no trade"), (0, "no trade")]
)
def test_only_a_trade_worth_its_costs_opens(
    make_config: Callable[..., Config], chance: float, result: str
) -> None:
    world = World(make_config(ai=AI, team=team()), Agents(decider=says(chance)))
    world.bar()
    outcome, reasons = world.last()
    assert outcome == result
    assert reasons[-1].startswith("expected result" if chance else "the AI named no target")
    # Written down and judged in every case, or it could never earn trust.
    (view,) = [v for v in world.store.views() if v["agent"].startswith("decider")]
    assert view["action"] == "buy"
    assert (view["chance"] or 0) == chance


def test_a_bad_record_stops_the_ai_and_it_is_told(make_config: Callable[..., Config]) -> None:
    config = make_config(ai=AI, team=team())
    agents = Agents(decider=says(0.8))
    world = World(config, agents)
    key = key_of(config.team.members[0])
    for i in range(60):
        bet = Bet(1, 1.0, 0.9, 1.2, i * DAY, i * DAY + 3600)
        world.store.log_view(0, key, "X", "buy", bet, chance=0.8)
    for id, bet in world.store.open_views("X"):
        world.store.settle_view(id, -1.0, bet.expires)
    world.bar()
    assert world.last()[0] == "no trade"
    told = agents.told["decider"]["experience"]["chances"]
    assert told["judged"] == 60
    assert told["came_true"] == 0
    assert told["part_of_a_claim_that_counts"] == 0


# --- strategies without proof ---
def test_a_strategy_without_proof_only_gathers_a_record(
    make_config: Callable[..., Config], model: Callable[..., StrategyModel]
) -> None:
    from fxwright.brain.core import Brain
    from fxwright.brokers.sim import Market, SimBroker
    from fxwright.engine import Engine
    from fxwright.synthetic import synthetic_market

    def run(*models: StrategyModel) -> Store:
        config = make_config()
        market: Market = synthetic_market(1_500, trend=0.3, seed=2)
        broker, store = SimBroker({"EURUSD": market}, config.costs, 10_000), Store(":memory:")
        brain = Brain(config)
        brain.load(list(models))
        engine = Engine(config, broker, store, brain, lambda _: None)
        for now in broker.timeline()[400:]:
            broker.set_time(now)
            engine.step()
            broker.settle()
        return store

    unproven = run()
    assert not unproven.orders("open", "closed")
    assert unproven.voters() == ["strategy:trend_breakout"]
    assert any(v["r"] is not None for v in unproven.views())
    assert run(model()).orders("open", "closed")


# --- one bet per currency ---
def test_one_currency_carries_no_more_than_one_trade_may_risk() -> None:
    def held(symbol: str, side: int) -> Position:
        stop = 1.1 - side * 0.0050  # 50 for 0.1 lot
        return Position(1, symbol, side, 0.1, 1.1, 0.0, stop, 0.0, "")

    def room(symbol: str, side: int, *positions: Position) -> float:
        return currency_room(symbol, side, positions, lambda _: EURUSD, 80.0)

    assert room("GBPUSD", 1) == 80
    assert room("GBPUSD", 1, held("EURUSD", 1)) == pytest.approx(30)  # both against the dollar
    assert room("USDCHF", -1, held("EURUSD", 1)) == pytest.approx(30)
    assert room("GBPUSD", -1, held("EURUSD", 1)) == 80  # the pound has a limit of its own
    assert room("EURUSD", -1, held("EURUSD", 1)) == pytest.approx(130)
    assert room("AUDNZD", 1, held("EURUSD", 1)) == 80
    assert room("EURUSD.m", 1, held("GBPUSD.m", 1), held("AUDUSD.m", 1)) == 0
    assert room("US500", 1, held("EURUSD", 1)) == float("inf")


# --- the past under other rules ---
def test_other_rules_use_only_what_was_known_then() -> None:
    bad = claims(100, won=0.2)
    free, gated = (rerun(bad, Rules(1, gate), DEMO) for gate in (False, True))
    assert len(free.earlier) + len(free.later) == 100
    assert 0 < len(gated.earlier) < 40  # it took a few losses to notice
    assert not gated.later
    changed = [*bad[:50], *(c._replace(r=2.0) for c in bad[50:])]
    first = rerun(changed, Rules(1, True), DEMO).earlier[: len(gated.earlier)]
    assert first == gated.earlier  # a better future does not change what was decided before


def test_a_pause_skips_what_comes_too_soon() -> None:
    close = [Claim("EURUSD", i * 7200.0, i * 7200.0 + 3600, 0.6, 2.0, 2.0) for i in range(20)]
    counts = {o.rules: len(o.earlier) + len(o.later) for o in compare(close, DEMO)}
    assert counts[Rules(1, False)] == 20
    assert counts[Rules(4, False)] == 7


def test_the_command_reports_from_a_database_of_an_older_version(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    file = tmp_path / "data" / "fxwright.db"
    file.parent.mkdir()
    old = sqlite3.connect(file)
    old.execute(
        "CREATE TABLE views (id INTEGER PRIMARY KEY, thought INTEGER NOT NULL, agent TEXT NOT NULL,"
        " time REAL NOT NULL, symbol TEXT NOT NULL, action TEXT NOT NULL, price REAL, stop REAL,"
        " target REAL, expires REAL, r REAL)"
    )
    old.execute(
        "INSERT INTO views VALUES(1, 0, 'strategy:x', 1, 'EURUSD', 'buy', 1, 0.9, 1.2, 9, 2)"
    )
    old.commit()
    old.close()
    config = tmp_path / "config.yaml"
    config.write_text(
        f"data_dir: {(tmp_path / 'data').as_posix()}\n"
        "markets: [{symbol: EURUSD, strategies: [trend_breakout]}]\n",
        encoding="utf-8",
    )
    assert main(["-c", str(config), "decisions"]) == 0
    said = capsys.readouterr().out
    assert "strategy:x" in said
    assert "+2.000R" in said
    assert "Too early" in said
