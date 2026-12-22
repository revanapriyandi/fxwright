"""The AI-led setup, deleting data, and choosing a file."""

from __future__ import annotations

import subprocess
from types import SimpleNamespace as NS
from typing import Any

import pytest

from fxwright.web import pick, planner
from fxwright.web.app import App

from .conftest import PRACTICE, Client


def rated(needs: str | None = "conservative", cost: float = 5.0) -> dict[str, Any]:
    return {"needs_profile": needs, "spread_pct_of_stop": cost}


CHOICES = [
    {"symbol": "EURUSD", "frames": {"H1": rated(), "H4": rated()}},
    {"symbol": "XAUUSD", "frames": {"H1": rated("small-account", 2.0)}},
    {"symbol": "GBPUSD", "frames": {"H1": rated(cost=3.0), "M15": rated()}},
]
DEMO = {"markets": PRACTICE["markets"]}


class Planner:
    def __init__(self, **changes: Any) -> None:
        self.told = ""
        self.answer = {
            "summary": "Calm start",
            "markets": [
                {"symbol": "EURUSD", "timeframe": "H4", "reason": "Cheap"},
                {"symbol": "XAUUSD", "timeframe": "H1", "reason": "Bold"},
                {"symbol": "NOPE", "timeframe": "H1", "reason": "Invented"},
            ],
            "profile": "small-account",
            "profile_reason": "",
            "strategies": ["trend_breakout", "magic"],
            "strategies_reason": "",
            "mission": "Watch",
            "wake_minutes": 1,
            "rules": "# Rules",
            "caution": "Losses are normal",
            "questions": [{"question": "When?", "options": ["Day", "Night"]}],
            **changes,
        }

    def fill(self, system: str, text: str, shape: Any) -> Any:
        self.told = text
        return shape.model_validate(self.answer)


def ask(client: Client, monkeypatch: pytest.MonkeyPatch, model: Planner, **about: Any) -> Any:
    monkeypatch.setattr("fxwright.web.app.ai.route", lambda *_: model)
    body = {
        "ai": True,
        "config": DEMO,
        "language": "id",
        "about": {"loss_pct": 10, "style": "week", **about},
        "account": {"equity": 5000, "currency": "USD", "is_demo": True, "choices": CHOICES},
    }
    return client.post("/api/plan", body)


def test_the_plan_of_the_ai_stays_within_what_the_owner_can_bear(
    client: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    model = Planner()
    status, plan = ask(client, monkeypatch, model)
    assert status == 200
    assert [(m["symbol"], m["timeframe"]) for m in plan["markets"]] == [("EURUSD", "H4")]
    assert plan["markets"][0]["strategies"] == ["trend_breakout"]
    assert plan["profile"] == "conservative"  # not the bold one it asked for
    assert (plan["risk"]["max_drawdown_pct"], plan["risk"]["max_daily_loss_pct"]) == (10, 2)
    assert plan["wake_minutes"] == 15
    assert "XAUUSD" not in model.told  # it never even sees what the owner cannot afford
    assert len(plan["questions"]) == 1
    assert ask(client, monkeypatch, model, answered="yes")[1]["questions"] == []


def test_an_invented_market_is_replaced_by_a_measured_one(
    client: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    nothing = Planner(markets=[{"symbol": "NOPE", "timeframe": "H1", "reason": ""}])
    plan = ask(client, monkeypatch, nothing)[1]
    assert [m["symbol"] for m in plan["markets"]] == ["GBPUSD", "EURUSD"]  # cheapest first


def test_it_says_so_when_no_market_is_affordable(
    client: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("fxwright.web.app.ai.route", lambda *_: Planner())
    dear = [{"symbol": "EURUSD", "frames": {"H1": rated("small-account")}}]
    body = {"config": DEMO, "about": {"loss_pct": 5}, "account": {"choices": dear}}
    status, answer = client.post("/api/plan", body)
    assert status == 409
    assert "No market fits" in answer["error"]


def test_practice_gets_a_plan_without_an_ai(client: Client) -> None:
    body = {
        "config": {**PRACTICE, "broker": {"type": "practice", "practice_balance": 10_000}},
        "about": {"loss_pct": 15, "style": "days"},
        "account": {},
    }
    status, plan = client.post("/api/plan", body)
    assert status == 200
    assert {m["timeframe"] for m in plan["markets"]} == {"H4"}  # one bar length at a time
    config = {**body["config"], "markets": plan["markets"], "risk": plan["risk"]}  # type: ignore[dict-item]
    markets = [{k: m[k] for k in ("symbol", "timeframe", "strategies")} for m in plan["markets"]]
    assert client.post("/api/settings", {"config": {**config, "markets": markets}})[0] == 200


def test_the_measurements_fit_the_account() -> None:
    from fxwright.web.settings import validate

    config = validate({**PRACTICE, "broker": {"type": "practice", "practice_balance": 50}})
    rows = planner.practice_choices(config)
    assert len(rows) == 4
    assert all(
        frame["needs_profile"] != "conservative" for r in rows for frame in r["frames"].values()
    )


# --- deleting ---
def fill(app: App) -> None:
    app.with_store(lambda _, store: store.log_decision(1, "EURUSD", "no trade", ["x"]))
    app.with_store(lambda _, store: store.set("lessons", [{"x": 1}]))
    app.with_store(lambda _, store: store.set("outlook:EURUSD", {}))
    app.with_store(lambda _, store: store.set("risk", {"day": "x"}))
    app.playbook().write("Rules", "text")


def test_each_part_is_deleted_alone(practice: Client) -> None:
    app = practice.server.app
    fill(app)
    stored = practice.get("/api/stored")[1]
    assert (stored["journal"]["decisions"], stored["experience"]["lessons"]) == (1, 1)
    assert practice.post("/api/erase", {"parts": ["experience"]}) == (200, {"configured": True})
    stored = practice.get("/api/stored")[1]
    assert (stored["journal"]["decisions"], stored["experience"]["lessons"]) == (1, 0)
    assert stored["playbook"]["files"] == 1
    assert practice.post("/api/erase", {"parts": ["models"]})[0] == 200
    assert app.with_store(lambda _, store: store.get("outlook:EURUSD")) is None
    assert app.with_store(lambda _, store: store.get("risk")) == {"day": "x"}
    for parts in ([], ["nonsense"], "all"):
        assert practice.post("/api/erase", {"parts": parts})[0] == 409


def test_everything_is_like_a_fresh_installation(practice: Client) -> None:
    app = practice.server.app
    fill(app)
    secret = {"FXWRIGHT_TELEGRAM_TOKEN": "1:abc"}
    assert practice.post("/api/settings", {"config": PRACTICE, "secrets": secret})[0] == 200
    (practice.folder / "my-notes.txt").write_text("mine")
    assert practice.post("/api/erase", {"parts": ["all"]}) == (200, {"configured": False})
    files = {p.name for p in practice.folder.rglob("*") if p.is_file()}
    assert files == {"my-notes.txt"}  # never a file that is not ours
    assert practice.get("/api/state")[1]["configured"] is False


def test_nothing_is_deleted_under_a_running_bot_or_an_open_trade(
    practice: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("fxwright.web.cleanup.is_locked", lambda config: True)
    assert "Stop the bot" in practice.post("/api/erase", {"parts": ["models"]})[1]["error"]
    monkeypatch.setattr("fxwright.web.cleanup.is_locked", lambda config: False)
    app = practice.server.app
    assert practice.post("/api/settings", {"config": DEMO})[0] == 200
    app.with_store(lambda _, store: store.adopt("a", "EURUSD", 1, 0.1, 7, 0))
    answer = practice.post("/api/erase", {"parts": ["all"]})
    assert "Close the open trades" in answer[1]["error"]
    assert app.config().markets


# --- the file window ---
def test_a_file_is_chosen_in_the_window_of_the_system(
    client: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    result = NS(returncode=0, stdout="C:\\Prógram\\terminal64.exe".encode())
    monkeypatch.setattr(subprocess, "run", lambda *_, **__: result)
    assert client.post("/api/pick-file")[1] == {"path": "C:\\Prógram\\terminal64.exe"}
    result.returncode = 1
    assert client.post("/api/pick-file")[0] == 409
    with pick._open:
        assert "already open" in client.post("/api/pick-file")[1]["error"]
    monkeypatch.setattr("fxwright.web.handler.is_loopback", lambda host: False)
    assert "opens on the computer" in client.post("/api/pick-file")[1]["error"]
