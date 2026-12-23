"""The team of agents, and what it does when the world does not go to plan."""

from __future__ import annotations

import time
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

import pytest

from fxwright.ai import Problem
from fxwright.brain.core import Brain
from fxwright.brain.experience import Bet, outcome, touched
from fxwright.brain.graph import graph, invented_numbers, problems
from fxwright.brain.mind import Brief, Finding, Mind, Verdict, key_of
from fxwright.brokers.sim import SimBroker
from fxwright.config import Config, TeamConfig, TeamMember
from fxwright.domain import Position, SendResult, SendStatus, Tick
from fxwright.engine import Engine
from fxwright.risk import RiskGuard
from fxwright.store import Store
from fxwright.synthetic import synthetic_market
from fxwright.team import leans

AI = {"connections": [{"provider": "codex", "model": "x"}]}
HEADLINE = {"n": 1, "title": "Fed cuts", "source": "a.com", "link": "", "time_utc": "2020-01-01"}


def trade(facts: dict[str, Any], action: str = "buy", reason: str = "All agree") -> Verdict:
    side = 1 if action == "buy" else -1
    room = 2 * facts["usual_bar_range"]
    price = facts["ask"] if side > 0 else facts["bid"]
    return Verdict(
        action=action,  # type: ignore[arg-type]
        stop=price - side * room,
        target=price + 2 * side * room,
        share=1,
        chance=0.8,
        reason=reason,
    )


def wait(facts: dict[str, Any]) -> Verdict:
    return Verdict(action="wait", stop=0, target=0, share=0, reason="Unclear")


class Agents:
    """One fake AI per member, by id."""

    def __init__(self, **answers: Callable[[dict[str, Any]], Any]) -> None:
        self.answers, self.told = answers, {}  # type: ignore[var-annotated]

    def connect(self, member: TeamMember) -> Any:
        agents = self

        class Model:
            def fill(self, system: str, text: str, shape: type) -> Any:
                import json

                facts = json.loads(text)
                agents.told[member.id] = facts
                return agents.answers[member.id](facts)

        return Model()


class World:
    def __init__(self, config: Config, agents: Agents, world: dict[str, Any] | None = None) -> None:
        self.broker = SimBroker({"EURUSD": synthetic_market(3_000)}, config.costs, 10_000)
        self.store, self.said, self.agents = Store(":memory:"), [], agents  # type: ignore[var-annotated]
        self.world = world or {}
        self.mind = Mind(
            lambda: agents.connect(config.team.members[0]),
            lambda symbol: {"world": dict(self.world)},
            members=config.team.members,
            connect_member=agents.connect,
        )
        self.brain = Brain(config)
        self.engine = Engine(
            config, self.broker, self.store, self.brain, self.said.append, mind=self.mind
        )
        self.times = iter(self.broker.timeline()[1_000:])
        self.by_hand: list[Position] = []
        self.broker.foreign = lambda: self.by_hand  # type: ignore[method-assign]

    def bar(self) -> None:
        self.broker.set_time(next(self.times))
        self.engine.step()
        while self.mind.is_thinking("EURUSD") and self.mind._answers.empty():
            time.sleep(0.001)
        self.engine.step()

    def last(self) -> tuple[str, list[str]]:
        import json

        row = self.store.decisions(1)[0]
        return row["outcome"], json.loads(row["reasons"])

    def kinds(self) -> list[str]:
        return [row["kind"] for row in self.store.incidents(50)]


def team(*members: dict[str, Any], **more: Any) -> dict[str, Any]:
    decider = {"id": "decider", "name": "D", "role": "decide"}
    return {"members": [decider, *members], **more}


SECOND = {"id": "second", "name": "S", "role": "second"}


# --- who may say what ---
@pytest.mark.parametrize(
    ("say", "answer", "result"),
    [
        ("now", "sell", "no trade"),  # opposite: cancelled
        ("now", "buy", "opened"),
        ("shadow", "sell", "opened"),  # written down only
        ("earned", "sell", "opened"),  # has not proved anything yet
    ],
)
def test_a_second_opinion_only_shrinks_or_cancels(
    make_config: Callable[..., Config], say: str, answer: str, result: str
) -> None:
    agents = Agents(decider=trade, second=lambda facts: trade(facts, answer))
    world = World(make_config(ai=AI, team=team({**SECOND, "say": say})), agents)
    world.bar()
    assert world.last()[0] == result
    voices = world.store.open_opinions("EURUSD")
    assert len(voices) >= 1  # judged later in every case


def test_doubt_halves_the_size(make_config: Callable[..., Config]) -> None:
    def risk(second: Callable[[dict[str, Any]], Any]) -> float:
        agents = Agents(decider=trade, second=second)
        world = World(make_config(ai=AI, team=team({**SECOND, "say": "now"})), agents)
        world.bar()
        return float(world.store.orders("open")[0]["risk_money"])

    assert risk(wait) == pytest.approx(risk(trade) / 2, rel=0.1)


def test_only_one_agent_decides_and_ids_are_unique() -> None:
    lead = {"id": "a", "name": "A", "role": "decide"}
    with pytest.raises(ValueError, match="only one"):
        TeamConfig.model_validate({"members": [lead, {**lead, "id": "b"}]})
    with pytest.raises(ValueError, match="same id"):
        TeamConfig.model_validate({"members": [lead, {**lead, "role": "second"}]})


def test_a_changed_agent_starts_a_record_of_its_own() -> None:
    one = TeamMember.model_validate(SECOND)
    assert key_of(one) != key_of(one.model_copy(update={"instructions": "Be bold"}))
    assert key_of(one) == key_of(one.model_copy(update={"name": "Other"}))


def test_an_agent_sees_only_its_sources(make_config: Callable[..., Config]) -> None:
    agents = Agents(decider=wait, second=wait)
    config = make_config(ai=AI, team=team({**SECOND, "sources": ["chart"]}))
    World(config, agents, {"headlines_last_24h": [HEADLINE], "vix": 17}).bar()
    seen = agents.told["second"]
    assert "chart" in seen
    assert not {"strategies", "trained_model", "experience", "account"} & set(seen)
    assert "headlines_last_24h" not in seen["world"]
    assert "strategies" in agents.told["decider"]


# --- the researcher ---
def finding(headline: int, **changes: Any) -> Finding:
    values = {
        **{"headline": headline, "currency": "USD", "what": "The Fed cut its rate"},
        **{"effect": "lowers", "strength": "large", "against_forecast": "unknown"},
        **{"priced_in": "no", "hours": 4},
        **changes,
    }
    return Finding.model_validate(values)


def test_the_decider_reads_findings_instead_of_text_from_outside(
    make_config: Callable[..., Config],
) -> None:
    brief = Brief(findings=[finding(1), finding(9)])  # the second one names no real headline
    agents = Agents(researcher=lambda facts: brief, decider=wait)
    researcher = {"id": "researcher", "name": "R", "role": "research"}
    config = make_config(ai=AI, team=team(researcher))
    world = World(config, agents, {"headlines_last_24h": [HEADLINE]})
    world.bar()
    seen = agents.told["decider"]["world"]
    assert "headlines_last_24h" not in seen
    assert [one["title"] for one in seen["findings"]] == ["Fed cuts"]
    agents.told.clear()
    world.bar()
    assert "researcher" not in agents.told  # the same news is not read twice
    assert agents.told["decider"]["world"]["findings"]


def test_a_silent_researcher_does_not_stop_the_team(make_config: Callable[..., Config]) -> None:
    def fail(_: dict[str, Any]) -> Any:
        raise Problem("limit reached", "limit")

    researcher = {"id": "researcher", "name": "R", "role": "research"}
    agents = Agents(researcher=fail, decider=wait)
    world = World(
        make_config(ai=AI, team=team(researcher)), agents, {"headlines_last_24h": [HEADLINE]}
    )
    world.bar()
    assert agents.told["decider"]["world"]["headlines_last_24h"]


# --- news is a plan, not a reason ---
def release(hours: float) -> dict[str, Any]:
    when = datetime.fromtimestamp(time.time() + hours * 3600, UTC).isoformat()
    return {"time_utc": when, "currency": "USD", "title": "CPI", "forecast": "2.1", "previous": "2"}


def test_a_release_alone_never_opens_a_trade(make_config: Callable[..., Config]) -> None:
    agents = Agents(decider=trade)
    world = World(make_config(ai=AI, team=team()), agents, {"high_impact_events": [release(-1)]})
    world.bar()
    told = agents.told["decider"]
    (plan,) = told["news_plans"]
    up, down = plan["scenarios"]
    assert up["stop"] < up["beyond"] < up["target"]
    assert down["stop"] > down["beyond"] > down["target"]
    supported = any(one.get("side") == "buy" for one in told["strategies"])
    outcome, reasons = world.last()
    assert supported or (outcome == "no trade" and "alone is no reason" in reasons[-1])


def test_news_ahead_does_not_forbid_trading(make_config: Callable[..., Config]) -> None:
    world = World(
        make_config(ai=AI, team=team()),
        Agents(decider=trade),
        {"high_impact_events": [release(5)]},
    )
    world.bar()
    assert world.last()[0] == "opened"


# --- things nobody planned ---
def hand(ticket: int = 7, stop: float = 0.0, lots: float = 0.01) -> Position:
    return Position(ticket, "EURUSD", -1, lots, 1.1, 0.0, stop, 0.0, "")


def test_the_owner_opens_changes_and_closes_a_position(make_config: Callable[..., Config]) -> None:
    world = World(make_config(ai=AI, team=team()), Agents(decider=wait))
    world.bar()
    for by_hand, words in (
        ([hand()], "is new"),
        ([hand(stop=1.12)], "was changed"),
        ([], "was closed"),
    ):
        world.by_hand = by_hand
        world.bar()
        row = world.store.incidents(1)[0]
        assert row["kind"] == "owner"
        assert words in row["what"]
    assert world.kinds().count("owner") == 3  # told once each, not at every step


def test_positions_of_the_owner_use_up_the_limits(make_config: Callable[..., Config]) -> None:
    world = World(make_config(ai=AI, team=team()), Agents(decider=trade))
    world.by_hand = [hand(lots=1.0)]  # no stop: counted as a move of 3%, more than allowed
    world.bar()
    outcome, reasons = world.last()
    assert outcome == "blocked"
    assert "already risk" in " ".join(reasons)


def test_managing_gives_the_owner_a_stop(make_config: Callable[..., Config]) -> None:
    config = make_config(ai=AI, team=team(owner_positions="manage"))
    world, stops = World(config, Agents(decider=wait)), []
    world.by_hand = [hand()]

    def protect(position: Position, stop: float) -> SendResult:
        stops.append(stop)
        world.by_hand = [hand(stop=stop)]
        return SendResult(SendStatus.FILLED, position.ticket)

    world.broker.protect = protect  # type: ignore[method-assign]
    world.bar()
    world.bar()
    assert len(stops) == 1


def test_without_any_ai_nothing_opens_and_the_plan_goes_on(
    make_config: Callable[..., Config],
) -> None:
    agents = Agents(decider=trade)
    world = World(make_config(ai=AI, team=team()), agents)
    world.bar()
    assert world.last()[0] == "opened"

    def fail(_: dict[str, Any]) -> Any:
        raise Problem("limit reached", "limit")

    agents.answers["decider"] = fail
    world.bar()
    assert world.last()[0] == "holding"
    assert world.broker.positions()[0].sl > 0
    assert "ai" in world.kinds()


def test_money_moving_in_or_out_is_neither_profit_nor_loss(
    make_config: Callable[..., Config],
) -> None:
    world = World(make_config(ai=AI, team=team()), Agents(decider=wait))
    world.bar()
    world.broker._balance = 5_000
    world.broker.cash_flows = lambda since: {1: -5_000.0}  # type: ignore[method-assign]
    world.bar()
    assert world.engine.guard.halted is None
    assert world.engine.guard.scale == 1
    assert "cash" in world.kinds()


def test_a_jump_makes_the_team_look_again(make_config: Callable[..., Config]) -> None:
    agents = Agents(decider=trade)
    world = World(make_config(ai=AI, team=team()), agents)
    world.bar()
    agents.answers["decider"] = lambda facts: Verdict(
        action="close", stop=0, target=0, share=0, reason="The market jumped"
    )
    real = world.broker.tick
    tick = real("EURUSD")
    assert tick is not None
    moved = tick.__class__(tick.time, tick.bid * 1.001, tick.ask * 1.001)
    spread = 10 * (moved.bid - tick.bid)
    world.broker.tick = lambda symbol: moved.__class__(  # type: ignore[method-assign]
        moved.time, tick.bid + spread, tick.ask + spread
    )
    world.engine.step()  # between two bars
    while world.mind.is_thinking("EURUSD") and world.mind._answers.empty():
        time.sleep(0.001)
    world.engine.step()
    assert "jump" in world.kinds()
    assert world.broker.positions() == []


def test_a_losing_ai_rests_and_returns_by_itself(make_config: Callable[..., Config]) -> None:
    world = World(make_config(ai=AI, team=team()), Agents(decider=trade))
    lead, store = world.engine.team, world.store
    store.recent_r = lambda *args: [-1.0, -0.8] * 15  # type: ignore[method-assign]
    lead.judge_lead(100.0)
    assert lead.is_benched
    assert store.get("learn_request")
    world.bar()
    assert world.broker.positions() == []  # it thinks along, but does not trade
    key = key_of(world.engine.config.team.members[0])
    for i in range(20):
        store.log_view(0, key, "X", "buy", Bet(1, 1.0, 0.9, 1.2, 200.0 + i, 300.0))
    for id, _ in store.open_views("X"):
        store.settle_view(id, 0.5, 300.0)
    lead.judge_lead(400.0)
    assert not lead.is_benched
    store.recent_r = lambda *args: []  # type: ignore[method-assign]
    assert lead.share == 0.5


# --- the picture of a decision ---
def test_a_decision_can_be_taken_apart_later(make_config: Callable[..., Config]) -> None:
    agents = Agents(decider=lambda facts: trade(facts, reason="Chance 77.7%"), second=wait)
    config = make_config(ai=AI, team=team({**SECOND, "say": "now"}))
    world = World(config, agents)
    world.bar()
    (row,) = world.store.thoughts(5)
    thought = world.store.thought(row["id"])
    assert thought is not None
    found = graph(thought)
    assert found["decision"]["action"] == "buy"
    assert {"signal", "agent"} <= {node["kind"] for node in found["nodes"]}
    assert all(node["weight"] is None for node in found["nodes"])  # nothing was measured yet
    assert "mismatch" in {one["kind"] for one in problems(thought)}
    assert {view["agent"].split(":")[0] for view in world.store.views()} == {"decider", "second"}


def test_figures_in_the_reason_must_exist() -> None:
    known = {"chance": 0.543, "price": 1.08345, "text": "forecast 2.1"}
    assert invented_numbers("54% at 1.0835, forecast 2.1, 2 of 3 agree", known) == []
    assert invented_numbers("RSI at 71.5", known) == ["71.5"]


def test_views_are_settled_by_the_prices(make_config: Callable[..., Config]) -> None:
    world = World(make_config(ai=AI, team=team()), Agents(decider=trade))
    for _ in range(150):
        world.bar()
    settled = [v for v in world.store.views() if v["r"] is not None]
    assert settled


# --- at once, and in sight ---
def test_the_first_decision_does_not_wait_for_a_bar(make_config: Callable[..., Config]) -> None:
    world = World(make_config(ai=AI, team=team()), Agents(decider=wait))
    start = next(world.times)
    world.broker.set_time(start)
    late = start + 1_800  # half an hour into the bar
    world.broker.now = lambda: float(late)  # type: ignore[method-assign]
    tick = world.broker.tick("EURUSD")
    assert tick is not None
    world.broker.tick = lambda symbol: tick.__class__(late, tick.bid, tick.ask)  # type: ignore[method-assign]

    def go() -> int:
        world.engine.step()
        world.engine.step()
        while world.mind.is_thinking("EURUSD") and world.mind._answers.empty():
            time.sleep(0.001)
        world.engine.step()
        return len(world.store.thoughts(50))

    assert go() == 1
    known = world.agents.told["decider"]
    assert known["running_bar"]["minutes_since_last_close"] == 30
    assert not any("stale" in one["now"] for one in known["strategies"])
    assert go() == 1  # and not again and again
    world.store.set("decide_now", True)
    assert go() == 2
    late += 11 * 60
    assert go() == 3  # its own look, after ten minutes


def test_the_owner_can_watch_every_step(make_config: Callable[..., Config], tmp_path: Any) -> None:
    from fxwright.live import Live, watch

    agents = Agents(decider=trade, second=wait)
    world = World(make_config(ai=AI, team=team({**SECOND, "say": "now"})), agents)
    world.mind.live = Live(tmp_path)
    world.bar()
    seen = watch(tmp_path)
    steps = seen["rounds"]["EURUSD"]["steps"]
    assert [one["id"] for one in steps] == ["decider", "second", "guard", "executor"]
    assert {one["state"] for one in steps} == {"done"}
    assert seen["rounds"]["EURUSD"]["result"] == "opened"
    assert [one.get("vote") for one in steps[:2]] == ["buy", "wait"]
    plan = seen["rounds"]["EURUSD"]["plan"]
    assert plan["action"] == "buy"
    assert plan["stop"] < plan["price"] < plan["target"]
    assert plan["lots"] == world.broker.positions()[0].volume
    assert "buy: All agree" in [one["text"] for one in seen["feed"]]


def test_a_named_price_wakes_the_team(make_config: Callable[..., Config]) -> None:
    levels: dict[str, float] = {}

    def look(facts: dict[str, Any]) -> Verdict:
        above = facts["bid"] + 0.5 * facts["usual_bar_range"]
        levels["above"] = above
        return wait(facts).model_copy(update={"wake_above": above, "wake_below": facts["bid"] + 1})

    agents = Agents(decider=look)
    world = World(make_config(ai=AI, team=team()), agents)
    world.bar()
    now, tick = world.broker.now(), world.broker.tick("EURUSD")
    assert tick is not None
    assert world.engine._wake["EURUSD"] == (0, levels["above"])  # one was reached already

    def go(later: float, price: float) -> int:
        moved = tick.__class__(int(now + later), price, price + tick.ask - tick.bid)
        world.broker.now = lambda: now + later  # type: ignore[method-assign]
        world.broker.tick = lambda symbol: moved  # type: ignore[method-assign]
        world.engine.step()
        while world.mind.is_thinking("EURUSD") and world.mind._answers.empty():
            time.sleep(0.001)
        world.engine.step()
        return len(world.store.thoughts(50))

    reached = levels["above"] + 0.0001
    assert go(90, tick.bid) == 1  # not there yet
    assert go(30, reached) == 1  # there, but a moment after the last look
    assert go(400, reached) == 2
    assert agents.told["decider"]["woken_by"] == "the price reached a level that you named"


def test_a_market_rests_after_a_trade_and_stops_after_losses(
    make_config: Callable[..., Config],
) -> None:
    config, store = make_config(), Store(":memory:")
    guard, noon = RiskGuard(config.risk, store), 1_700_049_600.0

    def closed(tag: str, when: float, pnl: float) -> None:
        store.adopt(tag, "EURUSD", 1, 0.01, 1, when)
        store.update_order(tag, status="closed", closed=when, pnl=pnl)

    assert guard.blocks_market("EURUSD", noon) == []
    closed("a", noon - 7_200, -1)
    assert guard.blocks_market("EURUSD", noon) == []
    closed("b", noon - 600, -1)
    assert len(guard.blocks_market("EURUSD", noon)) == 2  # resting, and two losses today
    assert guard.blocks_market("GBPUSD", noon) == []
    assert guard.blocks_market("EURUSD", noon + 86_400) == []


def test_the_page_of_the_agents(make_config: Callable[..., Config]) -> None:
    from fxwright.web.team import overview, thought

    config = make_config(ai=AI, team=team({**SECOND, "say": "now"}))
    world = World(config, Agents(decider=trade, second=wait))
    for _ in range(60):
        world.bar()
    seen = overview(config, world.store)
    lead, second = seen["members"]
    assert lead["trades"] == len(lead["curve"]) > 0
    assert lead["curve"][-1] == pytest.approx(lead["mean_r"] * lead["trades"])
    assert second["trades"] == 0
    assert second["against_lead"] is not None
    assert not second["against_lead"].get("is_enough", False)
    detail = thought(config, world.store, world.store.thoughts(100)[-1]["id"])
    assert {row["agent"] for row in detail["results"]} == {"D", "S"}


def test_news_that_matters_calls_the_team(make_config: Callable[..., Config]) -> None:
    from fxwright.duty import NewsWatch

    found = [finding(1)]
    agents = Agents(decider=wait, researcher=lambda facts: Brief(findings=found))
    researcher = {"id": "researcher", "name": "R", "role": "research"}
    headlines = [HEADLINE]
    world = World(
        make_config(ai=AI, team=team(researcher)), agents, {"headlines_last_24h": headlines}
    )
    called: list[str] = []
    watch = NewsWatch(world.mind, ["EURUSD"], called.append)
    watch.look("EURUSD")
    assert called == []  # what was there before the start is no news
    headlines.append({**HEADLINE, "n": 2, "title": "ECB hikes", "link": "https://b.com/2"})
    found.append(finding(2, currency="EUR", what="The ECB raised its rate"))
    watch.look("EURUSD")
    assert called == ["EURUSD"]
    watch.look("EURUSD")
    assert called == ["EURUSD"]  # read once
    headlines.append({**HEADLINE, "n": 3, "title": "Rumour", "link": "https://b.com/3"})
    found.append(finding(3, strength="small"))
    watch.look("EURUSD")
    assert called == ["EURUSD"]


def test_everybody_has_a_duty_between_two_rounds(make_config: Callable[..., Config]) -> None:
    world = World(make_config(ai=AI, team=team()), Agents(decider=wait))
    world.bar()
    duties = world.mind.live._duties
    assert duties["guard"].startswith("risk 0.0% of 2%")
    assert duties["executor"] == "0 positions guarded"
    assert duties["decider"].startswith("next look in")


def test_the_team_knows_at_once_what_the_owner_does(make_config: Callable[..., Config]) -> None:
    agents = Agents(decider=wait)
    world = World(make_config(ai=AI, team=team()), agents)
    world.bar()
    now, tick = world.broker.now(), world.broker.tick("EURUSD")
    assert tick is not None
    moved = tick.__class__(int(now + 60), tick.bid, tick.ask)
    world.broker.now = lambda: now + 60  # type: ignore[method-assign]
    world.broker.tick = lambda symbol: moved  # type: ignore[method-assign]
    world.by_hand.append(hand(stop=1.0))
    world.engine.step()
    while world.mind.is_thinking("EURUSD") and world.mind._answers.empty():
        time.sleep(0.001)
    world.engine.step()
    told = agents.told["decider"]
    assert told["woken_by"].startswith("the owner has just opened")
    assert len(told["account"]["opened_by_owner"]) == 1
    assert any("opened by hand" in line["text"] for line in world.mind.live._feed)
    assert len(world.store.thoughts(50)) == 2


def test_nobody_waits_for_news_that_was_just_read(make_config: Callable[..., Config]) -> None:
    asked: list[int] = []

    def read(_: dict[str, Any]) -> Brief:
        asked.append(1)
        return Brief(findings=[finding(1)])

    agents = Agents(decider=wait, researcher=read)
    researcher = {"id": "researcher", "name": "R", "role": "research"}
    headlines = [HEADLINE]
    world = World(
        make_config(ai=AI, team=team(researcher)), agents, {"headlines_last_24h": headlines}
    )
    world.bar()
    headlines.append({**HEADLINE, "n": 2, "title": "Something new"})
    world.bar()
    assert len(asked) == 1  # the round used what was at hand
    assert agents.told["decider"]["world"]["findings"][0]["what"] == "The Fed cut its rate"
    assert "headlines_last_24h" not in agents.told["decider"]["world"]
    world.mind.read_news("EURUSD")
    assert len(asked) == 2  # and the news is read beside it


# --- where the price goes first ---
def leaning(side: str, chance: float) -> Callable[[dict[str, Any]], Verdict]:
    return lambda facts: wait(facts).model_copy(update={"lean": side, "lean_chance": chance})


def test_waiting_still_shows_what_an_agent_knows(make_config: Callable[..., Config]) -> None:
    config = make_config(ai=AI, team=team(SECOND))
    agents = Agents(decider=leaning("buy", 0.6), second=leaning("sell", 0.7))
    world = World(config, agents)
    lead, second = (key_of(member) for member in config.team.members)
    for _ in range(120):
        world.bar()
    assert not world.store.orders("open", "closed")  # nothing is ever traded on it
    up, down = leans(world.store, lead), leans(world.store, second)
    assert up["judged"] > 20
    assert up["named_on_average"] == 0.6
    # Opposite answers about the same prices: one is right about as often as the other is wrong.
    assert abs(up["right"] / up["judged"] + down["right"] / down["judged"] - 1) < 0.25
    views = [v for v in world.store.views(f"lean:{lead}")]
    assert sum(v["r"] is None for v in views) <= 1  # one at a time
    for v in views:
        assert v["target"] - v["price"] == pytest.approx(v["price"] - v["stop"])
    told = agents.told["decider"]["experience"]["leans"]
    assert told["judged"] >= up["judged"] - 1


def test_guessing_is_told_apart_from_knowing() -> None:
    store = Store(":memory:")

    def record(key: str, right: int, wrong: int) -> str:
        for day in range(right + wrong):
            bet = Bet(1, 1.0, 0.9, 1.1, day * 86_400.0, 9.0)
            store.log_view(0, f"lean:{key}", key, "buy", bet, 0.6)
        for n, (id, _) in enumerate(store.open_views(key)):
            store.settle_view(id, 1.0 if n < right else -1.0, 9.0)
        return str(leans(store, key)["against_guessing"])

    assert record("a", 15, 5) == "too few"
    assert record("b", 52, 48) == "unclear"
    assert record("c", 60, 40) == "better"
    assert record("d", 40, 60) == "worse"


def test_a_view_is_judged_by_prices_after_it_only() -> None:
    hour = 3600.0
    bars = synthetic_market(3).bars
    start = float(bars.time[0])
    low, high = float(bars.low[0]), float(bars.high[0])
    middle = (low + high) / 2
    # Said half an hour into the first bar, whose low was reached before that for all we know.
    bet = Bet(1, middle, low, middle + 1, start + hour / 2, start + 99 * hour)
    only_first = bars[:1]
    assert outcome(bet, only_first, 3600) is None
    assert outcome(bet._replace(opened=start + 5), only_first, 3600) == -1.0
    assert touched(bet, Tick(0, low - 0.0001, low)) == -1.0
    assert touched(bet, Tick(0, middle, middle)) is None
    assert touched(bet, Tick(0, middle + 1, middle + 1)) == pytest.approx(1 / (middle - low))
    # A sell leaves at the ask, so the bid alone does not reach its target.
    sell = Bet(-1, 1.10, 1.11, 1.09, 0, 9)
    assert touched(sell, Tick(0, 1.0899, 1.0901)) is None
    assert touched(sell, Tick(0, 1.0898, 1.0900)) == pytest.approx(1.0)
