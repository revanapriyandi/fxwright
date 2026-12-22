from __future__ import annotations

from typing import Any

import pytest

from fxwright.web.app import App
from fxwright.web.insight import TOPICS, Insight

from .conftest import Client


def test_every_screen_can_ask_and_pays_once(
    practice: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[str] = []

    class Model:
        def fill(self, system: str, text: str, shape: Any) -> Any:
            asked.append(system + text)
            return Insight(gist="Too few trades.", points=[], next=[], mood="neutral")

    monkeypatch.setattr(App, "model", lambda app, task: Model())
    body = {"topic": "performance", "language": "id", "facts": {"trades": 3}}
    assert practice.post("/api/insight", body)[1]["gist"] == "Too few trades."
    practice.post("/api/insight", body)
    assert len(asked) == 1
    assert "Indonesian" in asked[0]
    assert TOPICS["performance"] in asked[0]
    practice.post("/api/insight", {**body, "again": True})
    assert len(asked) == 2
    assert practice.post("/api/insight", {**body, "topic": "secrets"})[0] == 422
