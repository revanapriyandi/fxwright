"""The bot judges the advisors by what happened after they spoke."""

from __future__ import annotations

import time
from collections.abc import Callable
from typing import Any

import numpy as np
import pytest

from fxwright.brain.core import Advice, Brain
from fxwright.brain.experience import ENOUGH, Bet, Opinion, judge, outcome
from fxwright.domain import Bars
from fxwright.lessons import KEY, recall
from fxwright.service.reflector import Lesson, Reflector
from fxwright.store import Store

HOUR = 3600


def bars(*prices: tuple[float, float, float], spread: float = 0.0) -> Bars:
    """High, low and close of one bar after the other, from hour 0."""
    high, low, close = np.array(prices, dtype=float).T
    n = len(prices)
    return Bars(np.arange(n) * HOUR, close, high, low, close, np.full(n, spread))


BUY = Bet(1, 1.10, 1.09, 1.12, opened=HOUR, expires=5 * HOUR)
SELL = Bet(-1, 1.10, 1.11, 1.08, opened=HOUR, expires=5 * HOUR)
CALM = (1.105, 1.095, 1.10)


@pytest.mark.parametrize(
    ("bet", "path", "expected"),
    [
        (BUY, [CALM, CALM, (1.121, 1.10, 1.12)], 2.0),
        (BUY, [CALM, CALM, (1.121, 1.089, 1.12)], -1.0),  # both in one bar: the loss counts
        (BUY, [(1.2, 1.0, 1.1), CALM], None),  # what happened before does not matter
        (BUY, [CALM, CALM, CALM, CALM, (1.106, 1.10, 1.105)], 0.5),  # held too long
        (SELL, [CALM, (1.10, 1.079, 1.08)], 2.0),
        (SELL, [CALM, (1.111, 1.10, 1.11)], -1.0),
    ],
)
def test_the_result_of_a_trade_nobody_made(bet: Bet, path: Any, expected: float | None) -> None:
    found = outcome(bet, bars(*path), HOUR)
    assert found == (None if expected is None else pytest.approx(expected))


def test_a_sell_leaves_at_the_ask() -> None:
    assert outcome(SELL, bars(CALM, (1.109, 1.10, 1.105), spread=0.002), HOUR) == -1


def test_a_voice_loses_its_say_only_when_its_doubts_were_wrong() -> None:
    noise = [(-1) ** i * 0.5 for i in range(ENOUGH)]
    wrong = judge("llm", [(0.0, 0.8 + n) for n in noise] + [(1.0, 0.1)])
    assert (wrong.muted, wrong.doubted, wrong.passed) == (True, ENOUGH, 1)
    assert not judge("llm", [(0.0, -0.5 + n) for n in noise]).muted
    assert not judge("llm", [(0.5, 2.0)] * (ENOUGH - 1)).muted  # too early to tell


def test_a_muted_ai_is_heard_but_not_followed(
    make_config: Callable[..., Any], model: Callable[..., Any]
) -> None:
    class Voice:
        def __init__(self, voice: str, is_ai: bool) -> None:
            self.voice, self.is_ai = voice, is_ai

        def review(self, *_: Any) -> Advice:
            return Advice(0.0, f"{self.voice}: no")

    signal: Any = object()
    brain = Brain(make_config(), [Voice("llm", True)])
    assert brain.advise(signal, [], 0, bars(CALM)).signal is None
    brain.muted = {"llm", "news"}
    decision = brain.advise(signal, [], 0, bars(CALM))
    assert (decision.signal, decision.multiplier) == (signal, 1.0)
    assert decision.opinions == [Opinion("llm", 0.0, "llm: no")]
    brain._advisors = [Voice("news", False)]  # a safety rule is never muted
    assert brain.advise(signal, [], 0, bars(CALM)).signal is None


def test_opinions_are_kept_until_they_are_settled() -> None:
    store = Store(":memory:")
    said = [Opinion("jev", 0.5, "a"), Opinion("llm", 1.0, "b")]
    store.log_opinions("EURUSD", "trend_breakout", BUY, said)
    waiting = store.open_opinions("EURUSD")
    assert [bet for _, bet in waiting] == [BUY, BUY]
    store.settle_opinion(waiting[0][0], 1.5)
    assert store.voices() == {"jev": [(0.5, 1.5)]}
    assert len(store.open_opinions("EURUSD")) == 1


def test_only_a_fault_in_the_decision_becomes_a_lesson() -> None:
    store = Store(":memory:")

    class Model:
        def fill(self, system: str, text: str, shape: Any) -> Any:
            assert "trend_breakout: buy, trend" in text
            assert "Not in the evidence: 99.9" in text
            assert '"r"' not in text  # the result stays hidden
            return Lesson(lesson="Wait for the news.", is_chance=False)

    reflector = Reflector(store, lambda: Model())  # type: ignore[arg-type, return-value]
    reflector.tick(1000)  # lessons begin now
    store._db.execute(
        "INSERT INTO orders(tag, symbol, strategy, side, volume, risk_money, status, created, "
        "closed, pnl) VALUES('a','EURUSD','trend_breakout',1,0.1,10,'closed',2000,3000,-10)"
    )
    store.log_decision(2001, "EURUSD", "opened", ["trend_breakout: buy, trend"])
    reflector.tick(3500)
    assert store.get(KEY) is None  # a loss alone teaches nothing
    store.set("lessons_until", 1000)
    answer = {"action": "buy", "reason": "RSI at 99.9", "stop": 1, "target": 2, "share": 1}
    said = [{"id": "d", "name": "D", "role": "decide", "answer": answer, "problem": ""}]
    known = {"trained_model": {"chance_buy_wins": 1, "chance_sell_wins": 0, "chance_needed": 0.5}}
    store.log_thought(2001, "EURUSD", "buy", "opened", {"known": known, "said": said})
    for _ in range(200):
        reflector.tick(4000)
        if store.get(KEY):
            break
        time.sleep(0.01)
    lesson = store.get(KEY)[0]
    assert (lesson["r"], lesson["lesson"]) == (-1.0, "Wait for the news.")
    assert recall(store, "EURUSD", "trend_breakout") == [
        "EURUSD trend_breakout: Wait for the news."
    ]
    reflector.tick(5000)
    assert len(store.get(KEY)) == 1  # one lesson per trade
