"""The owner takes part in the meeting of the agents."""

from __future__ import annotations

import time
from typing import Any

import pytest

from fxwright import ai
from fxwright.brain.talk import OWNER, Reply, add, for_decision
from fxwright.store import Store
from tests.web.conftest import PRACTICE, Client


def test_a_remark_counts_for_its_market_and_for_some_hours() -> None:
    store = Store(":memory:")
    add(store, OWNER, "Careful with gold today", "XAUUSD")
    add(store, OWNER, "I leave at five", "")
    add(store, "decider", "Understood", "XAUUSD")
    assert [one["said"] for one in for_decision(store, "XAUUSD")] == [
        "Careful with gold today",
        "I leave at five",
    ]
    assert [one["said"] for one in for_decision(store, "EURUSD")] == ["I leave at five"]
    old = [{**one, "time": one["time"] - 86_400} for one in store.get("talk")]
    store.set("talk", old)
    assert for_decision(store, "XAUUSD") == []


def test_every_agent_with_something_to_say_answers(
    client: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    told: list[str] = []

    class Model:
        def fill(self, system: str, text: str, shape: type) -> Any:
            told.append(text)
            is_lead = "You take the decisions" in system
            says = "The model gives a buy 41%" if is_lead else ""
            return Reply(says=says, feeling="doubtful", look_again=True)

    monkeypatch.setattr(ai, "route", lambda *_: Model())
    say = {"text": "Why not buy?", "symbol": "EURUSD"}
    client.post("/api/settings", {"config": PRACTICE})
    assert client.post("/api/team/say", say)[0] != 200  # nobody could answer

    connected = {"ai": {"connections": [{"provider": "codex", "model": "x"}]}}
    client.post("/api/settings", {"config": {**PRACTICE, **connected}})
    assert client.post("/api/team/say", {"text": " "})[0] != 200
    assert client.post("/api/team/say", say)[0] == 200
    for _ in range(200):
        _, seen = client.get("/api/team/live")
        if not seen["replying"]:
            break
        time.sleep(0.02)
    assert [(one["who"], one["feeling"]) for one in seen["talk"]] == [
        ("owner", ""),
        ("decider", "doubtful"),
    ]
    assert len(told) == 2  # the researcher was asked too, and had nothing to add
    assert "Why not buy?" in told[0]
