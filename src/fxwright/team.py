"""How far the agents of the team are trusted, and the record that decides about it.

Every agent answers the same question at the same bar. All answers are written down as trades that
could have been, and judged by the same prices and costs, whether they were carried out or not.
"""

from __future__ import annotations

import math
from typing import Any, NamedTuple

import numpy as np

from fxwright.ai import called
from fxwright.brain.chance import CAUTION, corrected, expected, running_cost, separate, trust
from fxwright.brain.core import Brain
from fxwright.brain.experience import Bet, Opinion, outcome, touched
from fxwright.brain.graph import problems
from fxwright.brain.mind import Answer, Said, key_of
from fxwright.config import Config
from fxwright.domain import TIMEFRAMES, Bars, Position, Signal, SymbolSpec, Tick
from fxwright.execution import Notify
from fxwright.intent import record
from fxwright.store import Store

RESERVE = "@"  # between the key of an agent and the connection that stood in
LEAN = "lean:"  # where an agent thinks the price goes first, before its key
_LEAN_BARS = 24  # by then the price has nearly always moved by one usual bar
_LEANS_NEEDED = 30
HOLD_BARS = 120  # after so many bars a view is settled at the price of that moment
STRATEGY_VIEW = "strategy:"  # what a strategy would have done, before its name
KEPT = "kept"  # what became of a position that was closed early, had it been kept
_NOISE_BARS, _NOISE_MOVE = 2, 0.5  # the first bars, and this part of a usual one from the entry
_BENCH = "bench"
_OWNERS = "record_owners"  # which connection the plain record of an agent belongs to
_SPEAKER = "decided_by"
_BACK_AFTER = 20  # views that have to be good on the whole
_CAREFUL_TRADES, _CAREFUL_SHARE = 10, 0.5  # after it is back


def _model_of(connection: str) -> str:
    """The id of a connection is provider, account and model: codex-1-gpt-6."""
    return connection.split("-", 2)[-1]


def voice_of(key: str) -> str:
    return f"agent:{key}"


def settle_by_price(store: Store, symbol: str, tick: Tick, now: float) -> None:
    """A view is decided the moment the price gets there, not a bar later."""
    for id, bet in store.open_views(symbol):
        if (r := touched(bet, tick)) is not None:
            store.settle_view(id, r, now)


def settle_by_bars(store: Store, symbol: str, bars: Bars, seconds: int) -> None:
    """Catches what happened while nobody watched."""
    for id, bet in store.open_views(symbol):
        if (r := outcome(bet, bars, seconds)) is not None:
            store.settle_view(id, r, float(bars.time[-1]) + seconds)


class EarlyCloses(NamedTuple):
    """What positions closed by the AI would have made from then on. Above 0: keeping was better."""

    all: list[float]
    noise: list[float]  # closed soon after the start, while the price had hardly moved


def early_closes(store: Store) -> EarlyCloses:
    found = EarlyCloses([], [])
    for view in store.views(KEPT):
        if view["r"] is None:
            continue
        found.all.append(view["r"])
        thought = store.thought(view["thought"])
        known = thought["body"]["known"] if thought else {}
        position, usual = known.get("open_position"), known.get("usual_bar_range")
        if not position or not usual:
            continue
        bars = position["opened_hours_ago"] * 3600 / TIMEFRAMES[known["bar_length"]]
        if bars <= _NOISE_BARS and abs(view["price"] - position["entry"]) <= _NOISE_MOVE * usual:
            found.noise.append(view["r"])
    return found


def _spread(rows: list[Any]) -> float:
    """How far luck alone moves the number of right answers, one standard error.

    Markets move together: when the dollar rises, one idea is right in ten of them. So the answers
    of a day count as one group. Taken as independent, 14 markets let an AI without any skill look
    better than guessing in up to 15% of our simulations instead of 5%. This way it was 4 to 8%.
    """
    _, day = np.unique([v["time"] // 86_400 for v in rows], return_inverse=True)
    sums = np.bincount(day, weights=[0.5 if v["r"] > 0 else -0.5 for v in rows])
    return math.sqrt(max(float((sums**2).sum()), len(rows) / 4))


def leans(store: Store, key: str) -> dict[str, Any]:
    """How often an agent knew where the price goes first. Guessing is right half of the time."""
    rows = [v for v in store.views(LEAN + key) if v["r"] is not None and v["action"] != "wait"]
    count, right = len(rows), sum(v["r"] > 0 for v in rows)
    errors = (right - count / 2) / _spread(rows) if count else 0.0
    verdict = "unclear"
    if count < _LEANS_NEEDED:
        verdict = "too few"
    elif abs(errors) >= 1.64:
        verdict = "better" if errors > 0 else "worse"
    named = [v["chance"] for v in rows if v["chance"]]
    return {
        "judged": count,
        "right": right,
        "markets": len({v["symbol"] for v in rows}),
        "named_on_average": round(sum(named) / len(named), 2) if named else None,
        "against_guessing": verdict,
    }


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

    def record_of(self, one: Said) -> str:
        """The key of the record that this answer goes into.

        When another AI steps in, it is another mind: its answers must not change what is known
        about the first one. Whoever answered first under a key owns the plain record. The same
        model through another account or server is the same mind.
        """
        if not one.by:
            return one.key
        owners: dict[str, str] = self._store.get(_OWNERS) or {}
        if one.key not in owners:
            owners[one.key] = one.first or one.by
            self._store.set(_OWNERS, owners)
        is_same = _model_of(owners[one.key]) == _model_of(one.by)
        return one.key if is_same else f"{one.key}{RESERVE}{one.by}"

    def lead_record(self, answer: Answer) -> str:
        lead = next((one for one in answer.said if one.role == "decide"), None)
        return self.record_of(lead) if lead else self._lead

    def _tell_who_decides(self, answer: Answer, now: float) -> None:
        lead = next((one for one in answer.said if one.role == "decide"), None)
        if lead is None or not lead.by:
            return
        known = self._store.get(_SPEAKER)
        if known == lead.by:
            return
        self._store.set(_SPEAKER, lead.by)
        before = known or lead.first or lead.by
        if before == lead.by:
            return  # the first answer ever
        what = f"{called(self._config, lead.by)} decides now instead of "
        what += called(self._config, before)
        is_back = lead.by == lead.first
        did = "The first choice is back." if is_back else "It is asked for what matters only."
        self._store.log_incident(now, "ai", "", what, did)
        self._notify(f"{what}. {did}")

    def worth(
        self, chance: float, signal: Signal, spec: SymbolSpec, record: str = ""
    ) -> tuple[float, str]:
        """What the trade earns on average in multiples of its risk, and how that was found."""
        if not chance or not signal.target_distance:
            return 0.0, "the AI named no target, or no chance to reach it"
        reward = signal.target_distance / signal.stop_distance
        cost = running_cost(signal, spec, self._config.costs)
        likely = corrected(chance, reward, self.trust_in(record or self._lead))
        value, needed = expected(likely, reward, cost), (1 + cost) / (1 + reward)
        return value, (
            f"expected result {value:+.2f}R: it names a chance of {chance:.0%}, its record makes "
            f"that {likely:.0%}, it takes {needed:.0%}"
        )

    def trust_in(self, record: str) -> float:
        return trust(self._store.claims(record), CAUTION[self._config.mode])

    def chances(self) -> dict[str, Any]:
        """For the AI itself: how the chances it named held up."""
        judged = separate(self._store.claims(self._lead))
        if not judged:
            return {"judged": 0}
        return {
            "judged": len(judged),
            "named_on_average": round(sum(c.chance for c in judged) / len(judged), 2),
            "came_true": round(sum((c.r + 1) / (1 + c.reward) for c in judged) / len(judged), 2),
            "part_of_a_claim_that_counts": round(self.trust_in(self._lead), 2),
        }

    def leans(self) -> dict[str, Any]:
        return leans(self._store, self._lead)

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
        self._tell_who_decides(answer, now)
        if tick is not None:
            self.write_leans(answer, tick, now)
            self._write_views(id, answer, tick, now, now + HOLD_BARS * seconds, held, result)
        return id

    def write_leans(self, answer: Answer, tick: Tick, now: float) -> None:
        """One at a time per agent and market: the next one starts when the last is decided."""
        room = float(answer.known.get("usual_bar_range") or 0.0)
        expires = now + _LEAN_BARS * TIMEFRAMES.get(str(answer.known.get("bar_length")), 3600)
        for one in answer.said:
            told = one.answer if one.role != "research" and one.answer else {}
            side = {"buy": 1, "sell": -1}.get(told.get("lean", "none"), 0)
            agent = LEAN + self.record_of(one)
            if not side or room <= 0 or self._store.has_open_view(agent, answer.symbol):
                continue
            # From the price at which it would leave, so that both ways are equally far.
            price = tick.bid if side > 0 else tick.ask
            bet = Bet(side, price, price - side * room, price + side * room, now, expires)
            self._store.log_view(0, agent, answer.symbol, told["lean"], bet, told["lean_chance"])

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
            word = action if side and is_sound else "wait"
            self._store.log_view(
                *(id, self.record_of(one), answer.symbol, word, bet),
                one.answer.get("chance", 0) if side else 0,
            )


def faults(store: Store, symbol: str, when: float) -> list[dict[str, Any]]:
    """What went wrong in the making of a decision, judged without looking at its result."""
    thought = store.thought_at(symbol, when)
    if thought is None:
        return []
    return [one for one in problems(thought) if one["kind"] in ("missing", "stale", "mismatch")]
