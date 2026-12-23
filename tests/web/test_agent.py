"""The agent: what it may do, when it has to ask, and how it wakes up by itself."""

from __future__ import annotations

import time
from collections.abc import Callable
from typing import Any, NamedTuple

import pytest

from fxwright.ai import Call, Said
from fxwright.config import Config
from fxwright.domain import Account, SendResult, SendStatus, SymbolSpec, Tick
from fxwright.intent import STRATEGY, Intent
from fxwright.synthetic import EURUSD
from fxwright.web.agent import orders
from fxwright.web.agent.tools import SCHEMAS, TOOLS
from fxwright.web.app import App

from .conftest import PRACTICE, Client

WEDNESDAY = 1_770_202_800.0


def text(words: str) -> Said:
    return Said([words], [])


def call(name: str, **given: Any) -> Said:
    return Said([], [Call("1", name, given)])


class FakeModel:
    """Plays back answers and remembers what it was told."""

    def __init__(self) -> None:
        self.answers: list[Said] = []
        self.told: list[list[Any]] = []
        self.systems: list[str] = []

    def turn(self, system: str, tools: list[Any], history: list[Any]) -> Said:
        self.told.append(list(history))
        self.systems.append(system)
        return self.answers.pop(0)


@pytest.fixture
def model(monkeypatch: pytest.MonkeyPatch) -> FakeModel:
    fake = FakeModel()
    monkeypatch.setattr(App, "model", lambda app: fake)
    monkeypatch.setattr(App, "has_ai", lambda app: True)
    return fake


def configure(client: Client, **agent: Any) -> App:
    assert client.post("/api/settings", {"config": {**PRACTICE, "agent": agent}})[0] == 200
    return client.server.app


def wait(app: App, until: Callable[[dict[str, Any]], bool]) -> dict[str, Any]:
    for _ in range(500):
        if until(state := app.agent.state()):
            return state
        time.sleep(0.01)
    raise AssertionError(state)


def rest(app: App) -> dict[str, Any]:
    return wait(app, lambda state: not state["busy"])


def test_every_tool_has_a_complete_description() -> None:
    assert len(SCHEMAS) == len(TOOLS)
    for tool in TOOLS.values():
        assert set(tool.optional) <= set(tool.properties)
        assert tool.kind != "act" or "reason" in tool.properties


@pytest.mark.parametrize(
    "name", ["get_status", "get_markets", "get_evidence", "get_decisions", "get_world", "get_tests"]
)
def test_tools_that_look_work_from_the_first_minute(practice: Client, name: str) -> None:
    TOOLS[name].run(practice.server.app, {})


def test_the_chart_is_told_in_figures(practice: Client) -> None:
    given = {"symbol": "EURUSD", "timeframe": "H4", "indicators": ["rsi", "ichimoku"]}
    found = TOOLS["get_chart"].run(practice.server.app, given)
    assert set(found["indicators_now_and_5_bars_ago"]) == {"rsi", "ichimoku"}
    assert found["lowest_300_bars"] <= found["last_price"] <= found["highest_300_bars"]


def test_the_evidence_of_every_strategy_can_be_read(
    practice: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    row = {"symbol": "EURUSD", "strategy": "a", "timeframe": "H1", "qualified": False, "gate": []}
    monkeypatch.setattr("fxwright.web.views.models", lambda config, store: [row])
    assert TOOLS["get_evidence"].run(practice.server.app, {}) == [row]


def test_it_looks_and_answers(practice: Client, model: FakeModel) -> None:
    model.answers = [call("get_settings"), text("Two positions at most.")]
    status, _ = practice.post("/api/agent", {"action": "say", "text": "Limits?", "language": "id"})
    items = rest(practice.server.app)["items"]
    assert status == 200
    assert [item["kind"] for item in items] == ["user", "look", "text"]
    assert '"max_open_positions": 2' in model.told[1][-1].items[0].content


def test_an_action_waits_for_the_owner(practice: Client, model: FakeModel) -> None:
    app = configure(practice, permission="suggest")
    for answer, state, positions in ((False, "declined", 2), (True, "done", 4)):
        change = {"path": "risk.max_open_positions", "value": "4", "reason": "x"}
        model.answers = [call("change_setting", **change), text("ok")]
        app.agent.act({"action": "say", "text": "Change it"})
        waiting = wait(app, lambda s: any(i.get("state") == "waiting" for i in s["items"]))
        assert app.config().risk.max_open_positions == 2
        step = next(i for i in waiting["items"] if i.get("state") == "waiting")
        app.agent.act({"action": "answer", "id": step["id"], "yes": answer})
        assert [i["state"] for i in rest(app)["items"] if i["kind"] == "act"][-1] == state
        assert app.config().risk.max_open_positions == positions


@pytest.mark.parametrize(
    "path",
    [
        "mode",
        "accept_live_risk",
        "broker.type",
        "plugins",
        "agent.permission",
        "ai.connections",
        "data_dir",
    ],
)
def test_some_doors_stay_closed(practice: Client, model: FakeModel, path: str) -> None:
    app = practice.server.app
    before = app.config()
    with pytest.raises(Exception, match="Only the owner"):
        TOOLS["change_setting"].run(app, {"path": path, "value": True, "reason": "x"})
    with pytest.raises(Exception, match="no such setting"):
        TOOLS["change_setting"].run(app, {"path": "risk.nothing", "value": 1, "reason": "x"})
    assert app.config() == before


def test_even_alone_in_demo_it_asks_before_changing_settings(
    practice: Client, model: FakeModel
) -> None:
    app = configure(practice, permission="act")
    done: list[str] = []
    app.control = lambda body: done.append(body["action"]) or {"status": {"bot": {}}}  # type: ignore[method-assign,func-returns-value]
    change = call("change_setting", path="risk.max_open_positions", value="9", reason="x")
    model.answers = [call("control_bot", action="learn", reason="x"), change, text("ok")]
    app.agent.act({"action": "say", "text": "Go"})
    waiting = wait(app, lambda s: any(i.get("state") == "waiting" for i in s["items"]))
    assert done == ["learn"]
    app.agent.act({"action": "clear"})
    assert waiting["items"][-1]["tool"] == "change_setting"
    assert app.config().risk.max_open_positions == 2


def test_an_agent_that_may_only_look_cannot_act(practice: Client, model: FakeModel) -> None:
    app = practice.server.app
    assert practice.post("/api/agent", {"action": "permit", "permission": "look"})[0] == 200
    model.answers = [call("control_bot", action="start", reason="x"), text("ok")]
    app.agent.act({"action": "say", "text": "Start"})
    steps = [i for i in rest(app)["items"] if i["kind"] == "act"]
    assert [(i["state"], "not act" in i["text"]) for i in steps] == [("failed", True)]
    assert practice.post("/api/agent", {"action": "permit", "permission": "all"})[0] == 422


# --- waking up ---
def test_it_works_on_its_mission_by_itself(
    practice: Client, model: FakeModel, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(App, "is_running", lambda app: False)
    asleep = configure(practice, mission="Watch gold", wake_minutes=30)
    asleep.agent._woke = 0
    asleep.agent.look(WEDNESDAY)
    assert model.told == []  # one switch for everything: a stopped bot does not think either
    monkeypatch.setattr(App, "is_running", lambda app: True)
    app = configure(practice, mission="Watch gold", wake_minutes=30)
    agent = app.agent
    agent._woke = agent._spoken = 0
    model.answers = [call("save_notes", text="Gold is calm"), text("Nothing to do.")]
    agent.look(WEDNESDAY)
    state = rest(app)
    assert [item["kind"] for item in state["items"]] == ["wake", "look", "text"]
    assert (state["notes"], state["mission"]) == ("Gold is calm", "Watch gold")

    agent.look(time.time())  # not due yet
    assert len(model.told) == 2
    model.answers = [text("Seen.")]
    agent._spoken = 0
    agent.notice("price alert, XAUUSD reached 4000")
    agent.look(WEDNESDAY)
    rest(app)
    first = model.told[-1][0].text
    assert len(model.told[-1]) == 1  # a clean table, with the notes instead of old talk
    assert "Gold is calm" in first
    assert "XAUUSD reached 4000" in first


def test_it_sleeps_at_the_weekend_and_without_a_mission(
    practice: Client, model: FakeModel, monkeypatch: pytest.MonkeyPatch
) -> None:
    practice.server.app.agent._woke = 0
    practice.server.app.agent.look(WEDNESDAY)
    app = configure(practice, mission="Watch gold", wake_minutes=30)
    app.agent._woke = 0
    app.agent.look(WEDNESDAY + 3 * 86_400)
    assert model.told == []
    assert (
        practice.post("/api/settings", {"config": {**PRACTICE, "agent": {"wake_minutes": 2}}})[0]
        == 422
    )


# --- orders ---
class Position(NamedTuple):
    ticket: int
    symbol: str = "GBPUSD"
    side: int = 1
    volume: float = 0.01
    open_price: float = 1.1
    sl: float = 1.099


class Broker:
    """What the order path asks of a broker."""

    def __init__(self) -> None:
        self.open: list[Position] = []
        self.sent: list[Any] = []

    def tick(self, symbol: str) -> Tick:
        return Tick(time.time(), 1.1, 1.1001)

    def foreign(self) -> list[Position]:
        return []

    def now(self) -> float:
        return WEDNESDAY

    def account(self) -> Account:
        return Account(1000.0, 1000.0, 1000.0, "USD", True)

    def spec(self, symbol: str) -> SymbolSpec:
        return EURUSD

    def positions(self) -> list[Position]:
        return self.open

    def send(self, order: Any) -> SendResult:
        self.sent.append(order)
        return SendResult(SendStatus.FILLED, ticket=9, price=1.1001)


ORDER = {"symbol": "EURUSD", "side": 1, "sl": 1.095, "tp": 1.11, "reason": "Trend and news agree"}


@pytest.fixture
def desk(practice: Client, monkeypatch: pytest.MonkeyPatch) -> Broker:
    app, broker = practice.server.app, Broker()
    monkeypatch.setattr(App, "is_running", lambda app: True)
    app.feed.broker = lambda work: work(broker)  # type: ignore[method-assign,assignment,arg-type]
    app.trading.account = lambda: {  # type: ignore[method-assign]
        "account": {"equity": 1000.0, "is_demo": True, "currency": "USD"},
        "positions": [
            {"ticket": 1, "owner": "you", "sl": 1.09, "side": 1},
            {"ticket": 2, "owner": "bot", "sl": 1.09, "side": 1},
        ],
        "pending": [],
    }
    app.with_store(
        lambda _, store: store.set("risk", {"day": "x", "day_equity": 1000.0, "peak": 1000.0})
    )
    return broker


def test_an_order_takes_the_path_of_the_bot(practice: Client, desk: Broker) -> None:
    app = practice.server.app
    found = orders.review(app, ORDER)
    assert found["refused"] == ""
    assert found["risk_pct"] <= app.config().risk.max_risk_per_trade_pct
    assert orders.place(app, ORDER)["result"] == "opened"
    (order,) = desk.sent
    assert order.tag.startswith("fxw-")
    rows = app.with_store(lambda _, store: [dict(row) for row in store.orders("open")])
    assert [(row["strategy"], row["expires"]) for row in rows] == [(STRATEGY, None)]
    reasons = app.with_store(lambda _, store: store.reasons_at("EURUSD", WEDNESDAY))
    assert "Trend and news agree" in reasons[0]


def test_it_shares_the_limits_with_the_bot(practice: Client, desk: Broker) -> None:
    app = practice.server.app
    desk.open = [Position(1), Position(2)]
    assert "2 positions already open" in orders.review(app, ORDER)["refused"]
    desk.open = [Position(1, "EURUSD")]
    assert "already a position in EURUSD" in orders.review(app, ORDER)["refused"]
    desk.open = []
    app.control({"action": "halt"})
    assert "halted" in orders.review(app, ORDER)["refused"]
    with pytest.raises(Exception, match="halted"):
        orders.place(app, ORDER)
    assert desk.sent == []


def test_it_does_not_trade_while_the_bot_is_off(practice: Client) -> None:
    with pytest.raises(Exception, match="switched off"):
        orders.review(practice.server.app, ORDER)


def test_a_stop_only_moves_closer(practice: Client, desk: Broker) -> None:
    app = practice.server.app
    orders.check_stop(app, {"ticket": 2, "sl": 1.095})
    with pytest.raises(Exception, match="invalid"):
        orders.check_stop(app, {"ticket": 2, "sl": 1.08})


def test_alone_it_only_touches_its_own_trades(
    practice: Client, model: FakeModel, desk: Broker
) -> None:
    app = practice.server.app
    closed: list[int] = []
    app.trading.change = lambda body: closed.append(body["ticket"]) or {}  # type: ignore[method-assign,func-returns-value]
    model.answers = [
        call("close_position", ticket=2, reason="x"),
        call("close_position", ticket=1, reason="x"),
    ]
    app.agent.act({"action": "say", "text": "Close all"})
    wait(app, lambda s: any(i.get("state") == "waiting" for i in s["items"]))
    app.agent.act({"action": "clear"})
    assert closed == [2]


def test_a_trade_decided_at_a_bar_waits_for_the_owner(practice: Client, desk: Broker) -> None:
    app = configure(practice, permission="suggest")
    want = Intent("EURUSD", 1, 1.095, 1.11, 1.0, "Trend")
    app.with_store(
        lambda _, store: store.set("proposal:EURUSD", {**want._asdict(), "time": time.time()})
    )
    app.agent.take_proposals(time.time())
    step = wait(app, lambda s: any(i.get("state") == "waiting" for i in s["items"]))["items"][-1]
    assert (step["tool"], step["check"]["refused"]) == ("place_order", "")
    app.agent.act({"action": "answer", "id": step["id"], "yes": True})
    wait(app, lambda s: s["items"][-1]["state"] == "done")
    assert len(desk.sent) == 1


# --- the rules of the owner ---
def test_the_playbook_reaches_the_ai(practice: Client, model: FakeModel) -> None:
    assert practice.post("/api/playbook", {"name": "Rules", "text": "Never on Mondays"})[0] == 200
    model.answers = [text("ok")]
    practice.server.app.agent.act({"action": "say", "text": "Hello"})
    rest(practice.server.app)
    assert "Never on Mondays" in model.systems[0]
    assert "never lift a limit" in model.systems[0]
    for name in ("../x", "CON", "a/b", "", "x" * 80):
        assert practice.post("/api/playbook", {"name": name, "text": "x"})[0] == 409
    assert practice.post("/api/playbook/remove", {"name": "Rules"})[1] == []


def test_awake_by_itself_it_leaves_trading_to_the_team(
    practice: Client, model: FakeModel, monkeypatch: pytest.MonkeyPatch
) -> None:
    order = {"symbol": "EURUSD", "side": 1, "sl": 1.0, "tp": 2.0, "share": 1, "reason": "x"}
    app = configure(practice, mission="Watch gold", wake_minutes=30)
    monkeypatch.setattr(Config, "is_led_by_ai", property(lambda _: True))
    model.answers = [call("place_order", **order), text("ok")]
    app.agent._start("look", "wake", "look", True)
    (step,) = [i for i in rest(app)["items"] if i["kind"] == "act"]
    assert step["state"] == "failed"
    assert "Only the team" in step["text"]
