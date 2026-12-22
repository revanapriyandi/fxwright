"""The fast checks before a trade."""

from __future__ import annotations

import urllib.error
from typing import Any

import pytest

from fxwright import jev as access
from fxwright.brain.advisors import JevAdvisor, World
from fxwright.brain.picture import describe
from fxwright.config import JevConfig
from fxwright.data.news import Calendar, Headlines
from fxwright.domain import Signal
from fxwright.jev import Jev
from fxwright.synthetic import synthetic_market

BARS = synthetic_market(400).bars
SIGNAL = Signal("trend_breakout", "EURUSD", -1, 0.002, 0.003, 24)


def busy(code: int) -> urllib.error.HTTPError:
    return urllib.error.HTTPError("u", code, "", {}, None)  # type: ignore[arg-type]


class Provider:
    def __init__(self, *answers: Any) -> None:
        self.answers, self.requests = list(answers), []  # type: ignore[var-annotated]

    def __call__(self, url: str, body: Any, key: str, timeout: float) -> Any:
        self.requests.append((url, body, key))
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return {"answers": {name: {"type": "noul", "noul": p} for name, p in answer.items()}}


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(access, "_FIRST_PAUSE", 0.0)


def test_it_tries_again_while_the_provider_is_busy() -> None:
    provider = Provider(busy(529), busy(429), {"a": 0.9})
    assert Jev("vercel", "key", 5, provider).ask("state", {"a": "is it so"}) == {"a": 0.9}
    url, body, key = provider.requests[-1]
    assert (url.startswith("https://ai-gateway.vercel.sh/"), key) == (True, "key")
    assert body["model"] == "typesafe-ai/jev"
    assert body["questions"] == {"a": {"type": "noul", "instructions": "is it so"}}


@pytest.mark.parametrize(
    "answer", [busy(401), TimeoutError(), {"b": 0.5}, {"a": 7}, {"a": float("nan")}]
)
def test_a_bad_answer_is_no_answer(answer: Any) -> None:
    assert Jev("typesafe", "key", 5, Provider(answer)).ask("state", {"a": "x"}) is None


def advise(answer: Any, **settings: Any) -> tuple[float, Any]:
    provider = Provider(answer)
    world = World(Calendar("u", download=lambda _: b"[]"), Headlines([]), lambda now: 20.0)
    advisor = JevAdvisor(JevConfig(**settings), world, Jev("typesafe", "key", 5, provider))
    advice = advisor.review(SIGNAL, 1_770_000_000, BARS)
    return advice.multiplier, provider.requests[0][1]["state"]


@pytest.mark.parametrize(
    ("news", "shock", "chart", "expected"),
    [
        (0.1, 0.1, 0.1, 1.0),
        (0.7, 0.1, 0.1, 0.5),
        (0.1, 0.9, 0.1, 0.0),
        (0.1, 0.1, 0.99, 0.5),  # its view of the chart alone never cancels
    ],
)
def test_doubts_shrink_or_cancel(news: float, shock: float, chart: float, expected: float) -> None:
    multiplier, state = advise({"news": news, "shock": shock, "chart": chart})
    assert multiplier == expected
    assert (state["direction"], state["symbol"]) == ("sell", "EURUSD")
    assert 0 <= state["chart"]["rsi_0_to_100"] <= 100


def test_the_owner_decides_what_silence_means() -> None:
    assert advise(busy(401))[0] == 1
    assert advise(busy(401), on_error="block")[0] == 0


def test_without_a_key_nothing_is_asked() -> None:
    assert access.connect("typesafe", 5, lambda name: None) is None
    ok, text = access.check("vercel", lambda name: None)
    assert (ok, text) == (False, "Jev: AI_GATEWAY_API_KEY is not set")


def test_the_picture_of_a_dead_market_has_gaps_instead_of_errors() -> None:
    flat = synthetic_market(300).bars
    for prices in (flat.open, flat.high, flat.low, flat.close):
        prices[:] = 1.1
    found = describe(flat)
    assert found["cci"] is None
    assert set(found) == set(describe(BARS))
