"""What the page with the tools shows: limits of the AIs, tested ideas, other rules, currencies."""

from __future__ import annotations

import json
import math
import time
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from fxwright import ai
from fxwright.ai import Problem, Quota
from fxwright.ai.model import Window
from fxwright.brain.experience import Bet
from fxwright.brain.mind import key_of
from fxwright.config import Config, CostConfig, read_config
from fxwright.data.history import History
from fxwright.domain import SymbolSpec
from fxwright.store import Store
from fxwright.synthetic import synthetic_market
from fxwright.web import budget
from fxwright.web.costs import by_hour, cost_of
from fxwright.web.strength import currencies, together
from tests.web.conftest import PRACTICE, Client

TWO = [
    {"provider": "codex", "model": "best"},
    {"provider": "openrouter", "model": "spare"},
    {"provider": "mistral", "model": "silent"},
]


def saved(client: Client, **more: Any) -> Config:
    assert client.post("/api/settings", {"config": {**PRACTICE, **more}})[0] == 200
    return read_config(client.folder / "config.yaml")


# --- what is left ---
def test_every_ai_shows_what_it_has_left(client: Client, monkeypatch: pytest.MonkeyPatch) -> None:
    config = saved(client, ai={"connections": TWO})
    back, asked = time.time() + 600, []

    def quota_of(one: Any, keys: Any) -> Quota | None:
        asked.append(one.provider)
        if one.provider == "codex":
            return Quota("team", (Window(300, 100, back),), is_used_up=True, back=back)
        if one.provider == "openrouter":
            raise Problem("OpenRouter did not answer.")
        return None

    monkeypatch.setattr(budget, "quota_of", quota_of)
    ai.health_of(config).failed("codex-1-best", Problem("full", "limit", 600))
    status, found = client.get("/api/ai/quota")
    assert status == 200
    best, spare, silent = found["connections"]
    assert best["quota"]["windows"] == [{"minutes": 300, "used": 100, "resets": back}]
    assert best["resting"]
    assert (spare["quota"], spare["problem"]) == (None, "OpenRouter did not answer.")
    assert silent["quota"] is None
    assert not silent["tells"]
    assert spare["tells"]
    assert found["answers"] == "openrouter-1-spare"  # it stands in
    client.get("/api/ai/quota")
    assert len(asked) == 3  # kept for a while, because each question starts a program


def test_a_limit_that_was_refilled_ends_the_rest(
    client: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    config = saved(client, ai={"connections": TWO[:1]})
    monkeypatch.setattr(budget, "quota_of", lambda *_: Quota("team", (Window(300, 4),)))
    ai.health_of(config).failed("codex-1-best", Problem("full", "limit", 600))
    found = client.get("/api/ai/quota")[1]
    assert not found["connections"][0]["resting"]
    assert found["answers"] == "codex-1-best"
    # Another kind of trouble is not over because there is room in the plan.
    ai.health_of(config).failed("codex-1-best", Problem("gone", "access"))
    client.server.app.budgets.forget()
    assert client.get("/api/ai/quota")[1]["connections"][0]["resting"]


# --- ideas ---
def test_tested_ideas_are_listed_with_their_reason(practice: Client) -> None:
    assert practice.get("/api/research")[1] == {"ideas": []}
    folder = practice.folder / "data" / "practice"
    row = {
        "time": 5.0, "name": "Fade", "rule": "abc", "passed": False, "attempt": 1,
        "why": "Somebody pays", "reasons": ["confidence 0% < 95%"],
        "what": {"strategy": "timed_move", "symbols": ["EURUSD"]},
        "stats": {"trades": 10, "mean_r": -0.05, "mean_cost_r": 0.04, "confidence": 0,
                  "random_mean_r": -0.04, "random_as_good": 0.8},
    }  # fmt: skip
    before = {"trades": 1, "mean_r": 0, "mean_cost_r": 0, "confidence": 0}
    old = {**row, "time": 1.0, "name": "Old", "stats": before}
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "research.jsonl").write_text(f"{json.dumps(old)}\n{json.dumps(row)}\n")
    ideas = practice.get("/api/research")[1]["ideas"]
    assert [one["name"] for one in ideas] == ["Fade", "Old"]  # the newest first
    assert ideas[0]["before_costs"] == pytest.approx(-0.01)
    assert ideas[0]["coin_as_good"] == 0.8
    assert ideas[1]["coin_as_good"] is None  # written by an older version
    assert not ideas[0]["can_look_again"]


def test_only_a_known_idea_gets_its_final_look(practice: Client) -> None:
    status, answer = practice.post("/api/jobs", {"name": "research", "rule": "../../secret"})
    assert status == 422
    assert "idea" in json.dumps(answer)


def test_a_running_bot_is_not_disturbed_by_long_downloads(tmp_path: Path) -> None:
    history = History(tmp_path / "h.db", "x")
    history.save("EURUSD", "H4", synthetic_market(3_000, "H4").bars)
    history.save("GBPUSD", "H1", synthetic_market(500).bars)
    assert history.known(2_000) == {"H4": ["EURUSD"]}


# --- other rules ---
def test_the_same_decisions_under_other_rules(practice: Client) -> None:
    config = read_config(practice.folder / "config.yaml")
    found = practice.get("/api/what-if")[1]
    assert (found["named"], found["needed"], found["rules"]) == (0, 30, [])
    store = Store(config.data_dir / "fxwright.db")
    lead = key_of(next(m for m in config.team.members if m.role == "decide"))
    for i in range(40):
        store.log_view(0, lead, "EURUSD", "buy", Bet(1, 1.0, 0.9, 1.2, i * 1e5, 9e9), 0.6)
        store.settle_view(store.open_views("EURUSD")[-1][0], 2.0 if i % 2 else -1.0, i * 1e5 + 60)
    store.log_view(0, "strategy:x", "EURUSD", "buy", Bet(1, 1.0, 0.9, 1.2, 1, 9e9))
    store.settle_view(store.open_views("EURUSD")[-1][0], -1.0, 60)
    store.close()
    found = practice.get("/api/what-if")[1]
    assert found["named"] == 40
    assert [(r["pause_hours"], r["has_gate"]) for r in found["rules"]] == [
        (1, False), (1, True), (4, False), (4, True)
    ]  # fmt: skip
    assert found["rules"][0]["earlier"]["trades"] + found["rules"][0]["later"]["trades"] == 40
    assert {"who": "strategy:x", "trades": 1, "mean_r": -1.0} in found["records"]
    assert found["closed_early"]["all"] == {"trades": 0, "mean_r": None}


# --- currencies ---
def test_a_strong_currency_is_strong_whatever_it_is_paired_with() -> None:
    value = {"EUR": 0.02, "USD": 0.0, "JPY": -0.02}
    pairs = (("EUR", "USD"), ("USD", "JPY"), ("EUR", "JPY"))
    changes = {a + b: value[a] - value[b] for a, b in pairs}
    found = currencies(changes)
    assert list(found) == ["EUR", "USD", "JPY"]  # the strongest first
    assert found["EUR"] == pytest.approx(0.02)
    assert sum(found.values()) == pytest.approx(0)
    del changes["EURJPY"]  # a missing pair changes nothing
    assert currencies(changes)["JPY"] == pytest.approx(-0.02)


def test_markets_that_are_the_same_bet_are_found() -> None:
    rng = np.random.default_rng(0)
    base = rng.normal(size=80)
    returns = {
        "A": dict(enumerate(base)),
        "B": dict(enumerate(-base + rng.normal(0, 0.1, 80))),
        "C": dict(enumerate(rng.normal(size=80))),
        "NEW": {1: 0.1},  # too young to tell
    }
    found = {(row["a"], row["b"]): row["together"] for row in together(returns)}
    assert found["A", "B"] < -0.95
    assert abs(found["A", "C"]) < 0.4
    assert not any("NEW" in pair for pair in found)


def test_the_currencies_come_from_live_prices(practice: Client) -> None:
    status, found = practice.get("/api/strength")
    assert status == 200
    assert {row["currency"] for row in found["currencies"]} == {"EUR", "GBP", "AUD", "USD", "CAD"}
    for period in ("day", "week", "month"):
        assert math.isclose(sum(r[period] for r in found["currencies"]), 0, abs_tol=1e-6)


# --- what trading costs, and when ---
def test_the_costs_of_each_market_are_told_in_parts_of_the_risk(practice: Client) -> None:
    status, found = practice.get("/api/costs")
    assert status == 200
    rows = {row["symbol"]: row for row in found["rows"]}
    assert rows["EURUSD"]["mine"]
    assert not rows["GBPUSD"]["mine"]
    one = rows["EURUSD"]
    # The spread, and slipping on the way in and out, against a stop two usual bars away.
    slip = 2 * read_config(practice.folder / "config.yaml").costs.slippage_ticks
    paid = one["usual_spread"] + slip * one["tick_size"]
    assert one["cost_r"] == pytest.approx(paid / (2 * one["bar_range"]))
    assert one["cost_money"] > 0
    assert (one["night_buy_r"], one["night_sell_r"]) == (0, 0)  # practice charges no swap


def test_a_night_costs_what_the_broker_charges_on_that_side() -> None:
    bars = synthetic_market(300).bars
    spec = SymbolSpec("X", 0.00001, 1.0, 0.01, 0.01, 100, swap_long=-6.0, swap_short=2.0)
    row = cost_of(spec, bars, (1.1, 1.1002), CostConfig(slippage_ticks=0, commission_per_lot=7))
    stop_money = spec.money(2 * row["bar_range"], 1)
    assert row["night_buy_r"] == pytest.approx(6 / stop_money)
    assert row["night_sell_r"] == 0  # interest you might receive is not counted
    assert row["spread_now"] == pytest.approx(0.0002)
    spread_money = spec.money(row["usual_spread"], 1)
    assert row["cost_r"] == pytest.approx((spread_money + 7) / stop_money)


def test_the_busy_hours_are_told_apart(practice: Client) -> None:
    status, found = practice.get("/api/hours?symbol=EURUSD")
    assert status == 200
    assert [row["hour"] for row in found["hours"]] == list(range(24))
    assert found["days"] > 30
    assert practice.get("/api/hours?symbol=NONE")[0] >= 400
    bars = synthetic_market(24 * 40).bars
    wide = bars.time // 3600 % 24 == 13
    bars.high[wide] += 0.01
    hours = by_hour(bars)
    assert max(hours, key=lambda row: row["range"])["hour"] == 13


def test_everything_can_be_taken_to_a_spreadsheet(practice: Client) -> None:
    config = read_config(practice.folder / "config.yaml")
    store = Store(config.data_dir / "fxwright.db")
    store.log_decision(5.0, "EURUSD", "no trade", ["first", "second"])
    store.log_view(0, "lean:decider:ab", "EURUSD", "buy", Bet(1, 1.0, 0.9, 1.1, 6.0, 9e9), 0.6)
    store.log_view(0, "decider:ab", "EURUSD", "wait", Bet(1, 1.0, 0, 0, 6.0, 9e9))
    store.close()
    found = practice.get("/api/export?what=decisions")[1]
    assert found["columns"] == ["time_utc", "market", "result", "reasons"]
    [row] = found["rows"]
    assert row == ["1970-01-01 00:00:05", "EURUSD", "no trade", "first; second"]
    guesses = practice.get("/api/export?what=guesses")[1]
    assert len(guesses["rows"]) == 1
    assert guesses["rows"][0][guesses["columns"].index("chance")] == 0.6
    assert practice.get("/api/export?what=trades")[1]["rows"] == []
    assert practice.get("/api/export?what=passwords")[0] == 422
