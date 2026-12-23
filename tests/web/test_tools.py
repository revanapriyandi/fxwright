from __future__ import annotations

import time
from dataclasses import asdict
from typing import Any

import pytest

from fxwright.config import RiskConfig
from fxwright.domain import Order, Signal
from fxwright.risk import size_position
from fxwright.store import Store
from fxwright.synthetic import EURUSD

from .conftest import Client

NUMBERS = {"equity": 1000, "risk_pct": 1, "max_risk_pct": 1.5, "stop_distance": 0.002}


def test_the_calculator_agrees_with_real_orders(practice: Client) -> None:
    status, answer = practice.post("/api/size", {"spec": asdict(EURUSD), **NUMBERS})
    rules = RiskConfig(risk_per_trade_pct=1, max_risk_per_trade_pct=1.5)
    expected = size_position(EURUSD, 1000, 0.002, 1.0, rules)
    assert status == 200
    assert (answer["volume"], answer["risk_money"]) == (expected.volume, expected.risk_money)


@pytest.mark.parametrize(
    "change", [{"equity": "x"}, {"risk_pct": 50}, {"spec": {}}, {"equity": None}]
)
def test_the_calculator_refuses_nonsense(practice: Client, change: dict[str, Any]) -> None:
    body = {"spec": asdict(EURUSD), **NUMBERS, **change}
    assert practice.post("/api/size", body)[0] == 422


def test_prices_can_be_uploaded(practice: Client) -> None:
    good = b"time,open,high,low,close\n2024-01-02T00:00,1.1,1.2,1.0,1.15\n"
    path = "/api/import?symbol=EURUSD&timeframe=H1"
    assert practice.post(path, good) == (200, {"count": 1})
    assert practice.post(path, b"nothing useful")[0] == 409
    assert practice.post("/api/import?symbol=OTHER&timeframe=H1", good)[0] == 422


def test_trades_and_decisions_are_shown(practice: Client) -> None:
    store = Store(practice.folder / "data/practice/fxwright.db")
    now = time.time()
    signal = Signal("trend_breakout", "EURUSD", 1, 0.002, 0.003, 24)
    for tag, pnl in (("a", 15.0), ("b", -10.0)):
        order = Order(tag, "EURUSD", 1, 0.01, 1.0, 1.2)
        store.claim(order, signal, 10.0, now, now + 60)
        store.update_order(tag, status="closed", closed=now, pnl=pnl)
    store.log_decision(now, "EURUSD", "no trade", ["trend_breakout: no pattern"])
    store.log_decision(now, "GBPUSD", "opened", [])
    store.close()

    assert sorted(t["r"] for t in practice.get("/api/trades")[1]) == [-1.0, 1.5]
    assert practice.get("/api/state")[1]["status"]["today"] == {"count": 2, "pnl": 5.0}
    only = practice.get("/api/decisions?symbol=EURUSD")[1]
    assert [d["reasons"] for d in only] == [["trend_breakout: no pattern"]]


@pytest.mark.parametrize(
    "path",
    ["report?days=30", "models", "trades", "market?symbol=X", "context", "pictures", "log"],
)
def test_every_question_has_an_answer_before_the_first_run(practice: Client, path: str) -> None:
    assert practice.get(f"/api/{path}")[0] == 200


def test_the_owner_can_halt_and_resume(practice: Client) -> None:
    halted = practice.post("/api/bot", {"action": "halt"})[1]["status"]["halted"]
    assert halted == "stopped by the owner"
    assert practice.post("/api/bot", {"action": "resume"})[1]["status"]["halted"] is None
    assert practice.post("/api/bot", {"action": "dance"})[0] == 422


def test_terminals_and_packages_are_listed(practice: Client) -> None:
    status, found = practice.get("/api/terminals")
    assert status == 200
    assert set(found) == {"supported", "connector", "remote", "terminals"}
    assert found["remote"] is False  # never on the computer of the owner
    assert practice.post("/api/screen", {"kind": "open"})[0] == 409
    assert set(practice.get("/api/settings")[1]["packages"]) == {"mt5", "claude"}
    # Only known packages can be installed.
    assert practice.post("/api/jobs", {"name": "add", "package": "evil"})[0] == 422
