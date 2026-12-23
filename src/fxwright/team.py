"""How far the agents of the team are trusted, and the record that decides about it.

Every agent answers the same question at the same bar. All answers are written down as trades that
could have been, and judged by the same prices and costs, whether they were carried out or not.
"""

from __future__ import annotations

from typing import Any

from fxwright.brain.core import Brain
from fxwright.brain.experience import Bet, Opinion
from fxwright.brain.graph import problems
from fxwright.brain.mind import Answer, key_of
from fxwright.config import Config
from fxwright.domain import TIMEFRAMES, Position, Tick
from fxwright.execution import Notify
from fxwright.intent import record
from fxwright.store import Store

HOLD_BARS = 120  # after so many bars a view is settled at the price of that moment
KEPT = "kept"  # what became of a position that was closed early, had it been kept
_BENCH = "bench"
_BACK_AFTER = 20  # views that have to be good on the whole
_CAREFUL_TRADES, _CAREFUL_SHARE = 10, 0.5  # after it is back


def voice_of(key: str) -> str:
    return f"agent:{key}"


class Team:
    def __init__(self, config: Config, store: Store, brain: Brain, notify: Notify) -> None:
        self._config, self._store, self._brain, self._notify = config, store, brain, notify
        members = [m for m in config.team.members if m.enabled]
        self._members = {key_of(m): m for m in members}
        self._lead = next((key_of(m) for m in members if m.role == "decide"), "")

    # --- the one who decides ---
    def _bench(self) -> dict[str, float]:
        return self._store.get(_BENCH) or {"since": 0.0, "back": 0.0}

    @property
    def is_benched(self) -> bool:
        return bool(self._bench()["since"])

    def judge_lead(self, now: float) -> None:
        """An AI that clearly loses stops trading by itself, and returns once its views are good."""
        state = self._bench()
        if not state["since"]:
            if record(self._store, state["back"])["failing"]:
                self._store.set(_BENCH, {**state, "since": now})
                self._store.set("learn_request", True)
                what = "the trades of the AI lost clearly"
                did = (
                    "It only thinks along from now on, the proven strategies decide, and the "
                    "models learn again. It returns when its views have been good for a while."
                )
                self._store.log_incident(now, "bench", "", what, did)
                self._notify(f"The AI rests: {what}. {did}")
            return
        views = [v for v in self._store.views(self._lead, state["since"]) if v["r"] is not None]
        results = [v["r"] for v in views if v["action"] != "wait"][-_BACK_AFTER:]
        if len(results) == _BACK_AFTER and sum(results) > 0:
            self._store.set(_BENCH, {"since": 0.0, "back": now})
            what = f"the last {_BACK_AFTER} views of the AI were good on the whole"
            did = f"It decides again, with half the size for {_CAREFUL_TRADES} trades."
            self._store.log_incident(now, "bench", "", what, did)
            self._notify(f"The AI is back: {what}. {did}")

    @property
    def share(self) -> float:
        """Smaller for the first trades after a rest."""
        back = self._bench()["back"]
        is_new = back and record(self._store, back)["trades"] < _CAREFUL_TRADES
        return _CAREFUL_SHARE if is_new else 1.0

    # --- the others ---
    def second_opinions(self, answer: Answer) -> list[tuple[Opinion, bool]]:
        """What each of them means for the trade, and whether it counts."""
        verdict, found = answer.verdict, []
        for one in answer.said:
            if one.role != "second" or one.answer is None or verdict is None:
                continue
            wants = one.answer["action"]
            multiplier = 1.0 if wants == verdict.action else 0.5 if wants == "wait" else 0.0
            text = f"{one.name}: {wants}. {one.answer['reason'][:200]}"
            found.append((Opinion(voice_of(one.key), multiplier, text), self.counts(one.key)))
        return found

    def counts(self, key: str) -> bool:
        member, voice = self._members.get(key), voice_of(key)
        if member is None or member.say == "shadow" or voice in self._brain.muted:
            return False
        return member.say == "now" or voice in self._brain.earned

    # --- writing down ---
    def write_down(
        self, answer: Answer, tick: Tick | None, now: float, result: str,
        reasons: list[str], held: Position | None,
    ) -> int:  # fmt: skip
        """The whole decision, so that it can be looked at again without asking an AI again."""
        said = [
            {**one._asdict(), "counted": one.role != "second" or self.counts(one.key)}
            for one in answer.said
        ]
        incidents = [dict(row) for row in self._store.incidents(5, now - 3600)]
        body = {"known": answer.known, "said": said, "reasons": reasons, "incidents": incidents}
        action = answer.verdict.action if answer.verdict else "none"
        id = self._store.log_thought(now, answer.symbol, action, result, body)
        seconds = TIMEFRAMES.get(str(answer.known.get("bar_length")), 3600)
        if tick is not None:
            self._write_views(id, answer, tick, now, now + HOLD_BARS * seconds, held, result)
        return id

    def _write_views(
        self, id: int, answer: Answer, tick: Tick, now: float, expires: float,
        held: Position | None, result: str,
    ) -> None:  # fmt: skip
        if held is not None:
            if result == "closed" and held.sl:
                price = tick.bid if held.side > 0 else tick.ask
                target = held.tp or price + held.side * 100 * abs(price - held.sl)
                bet = Bet(held.side, price, held.sl, target, now, expires)
                word = "buy" if held.side > 0 else "sell"
                self._store.log_view(id, KEPT, answer.symbol, word, bet)
            return
        for one in answer.said:
            if one.role == "research" or one.answer is None:
                continue
            action, stop, target = (one.answer[k] for k in ("action", "stop", "target"))
            side = {"buy": 1, "sell": -1}.get(action, 0)
            price = tick.ask if side >= 0 else tick.bid
            is_sound = side * (price - stop) > 0 and side * (target - price) > 0
            bet = Bet(side, price, stop, target, now, expires)
            self._store.log_view(
                id, one.key, answer.symbol, action if side and is_sound else "wait", bet
            )


def faults(store: Store, symbol: str, when: float) -> list[dict[str, Any]]:
    """What went wrong in the making of a decision, judged without looking at its result."""
    thought = store.thought_at(symbol, when)
    if thought is None:
        return []
    return [one for one in problems(thought) if one["kind"] in ("missing", "stale", "mismatch")]
