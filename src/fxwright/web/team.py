"""The page of the agents: who they are, how they did, and how a decision came about."""

from __future__ import annotations

import logging
import threading
import time
from itertools import accumulate
from typing import TYPE_CHECKING, Any

from pydantic import ValidationError

from fxwright import ai
from fxwright.brain import talk
from fxwright.brain.compare import ENOUGH, paired
from fxwright.brain.experience import ENOUGH as DOUBTS
from fxwright.brain.experience import judge
from fxwright.brain.graph import REMOVED, graph
from fxwright.brain.mind import ask, key_of, research
from fxwright.config import Config, TeamMember
from fxwright.domain import FatalError
from fxwright.engine import DECIDE_NOW
from fxwright.memory import Memory
from fxwright.playbook import Playbook
from fxwright.risk import RiskGuard
from fxwright.store import Store
from fxwright.team import KEPT, LEAN, RESERVE, leans, voice_of
from fxwright.web.inputs import number, problem

if TYPE_CHECKING:
    from fxwright.web.app import App

log = logging.getLogger(__name__)
_LONGEST = 500  # letters of one remark
_ASKED = 2  # times per part of the evidence; more is better and costs more
_MOST = 200


def _mean(values: list[float]) -> float | None:
    return sum(values) / len(values) if values else None


def _standing(member: TeamMember, key: str, store: Store) -> dict[str, Any]:
    """How far this agent counts right now, and what is missing."""
    results = store.voices().get(voice_of(key), [])
    record = judge(voice_of(key), results)
    if member.role != "second":
        counts = True
    elif member.say == "shadow" or record.muted:
        counts = False
    else:
        counts = member.say == "now" or record.earned
    return {
        "counts": counts,
        "doubted": record.doubted,
        "doubted_r": record.doubted_r,
        "doubts_needed": DOUBTS,
        "muted": record.muted,
    }


def _reserves(config: Config, store: Store, key: str) -> list[dict[str, Any]]:
    """Other AIs that stood in for this agent, each with a record of its own."""
    start = f"{LEAN}{key}{RESERVE}"
    found = [voter.removeprefix(start) for voter in store.voters() if voter.startswith(start)]
    return [
        {"name": ai.called(config, id), "leans": leans(store, f"{key}{RESERVE}{id}")}
        for id in found
    ]


def overview(config: Config, store: Store) -> dict[str, Any]:
    latest = [store.thought(row["id"]) for row in store.thoughts(30)]
    said = [one for thought in latest if thought for one in thought["body"]["said"]]
    lead = next((m for m in config.team.members if m.role == "decide" and m.enabled), None)
    lead_views = {v["thought"]: v for v in store.views(key_of(lead))} if lead else {}
    members = []
    for member in config.team.members:
        key = key_of(member)
        views = store.views(key)
        settled = [v for v in views if v["r"] is not None]
        trades = [v["r"] for v in settled if v["action"] != "wait"]
        both = [v for v in settled if (o := lead_views.get(v["thought"])) and o["r"] is not None]
        members.append(
            {
                **member.model_dump(),
                "key": key,
                "asked": len(views),
                "trades": len(trades),
                "won": sum(r > 0 for r in trades),
                "mean_r": _mean(trades),
                "curve": list(accumulate(trades)),
                "leans": leans(store, key),
                "reserves": _reserves(config, store, key),
                "last": next((one for one in said if one["key"] == key), None),
                "standing": _standing(member, key, store),
                "against_lead": paired(
                    [v["r"] for v in both], [lead_views[v["thought"]]["r"] for v in both]
                )._asdict()
                if member.role == "second"
                else None,
            }
        )
    kept = [v["r"] for v in store.views(KEPT) if v["r"] is not None]
    bench = store.get("bench") or {}
    return {
        "members": members,
        "enough": ENOUGH,
        "leader": "ai" if config.is_led_by_ai else "strategies",
        "benched_since": bench.get("since") or None,
        "size": RiskGuard(config.risk, store).scale,
        # Above zero: holding on would have been better than closing early.
        "closed_early": {"trades": len(kept), "mean_r": _mean(kept)},
        "owner_positions": config.team.owner_positions,
        "incidents": [dict(row) for row in store.incidents(100)],
    }


def thoughts(store: Store, limit: int, symbol: str) -> list[dict[str, Any]]:
    return [dict(row) for row in store.thoughts(min(limit, _MOST), symbol)]


def thought(config: Config, store: Store, id: int) -> dict[str, Any]:
    found = store.thought(id)
    if found is None:
        raise FatalError("This decision is no longer stored.")
    names = {key_of(m): m.name for m in config.team.members}
    results = [
        {
            "agent": names.get(v["agent"], v["agent"].split(":")[0]),
            "action": v["action"],
            "r": v["r"],
        }
        for v in store.views(thought=id)
    ]
    keys = ("id", "time", "symbol", "action", "outcome")
    known = found["body"]["known"]
    return {
        **{key: found[key] for key in keys},
        **graph(found),
        "results": results,
        "bar_length": known.get("bar_length"),
        "price": known.get("bid"),
        "measuring": id in _measuring,
    }


_measuring: set[int] = set()


class TeamDesk:
    """Trying out an agent, and finding out what a decision really hung on."""

    def __init__(self, app: App) -> None:
        self._app = app
        self._one_at_a_time = threading.Lock()
        self._replying: dict[str, int] = {}  # agents, and how many answers they still owe

    # --- the owner takes part ---
    def conversation(self) -> dict[str, Any]:
        said = self._app.with_store(lambda _, store: talk.lines(store))
        return {
            "now": time.time(),
            "talk": said,
            "replying": [id for id, n in self._replying.items() if n > 0],
        }

    def say(self, body: dict[str, Any]) -> dict[str, Any]:
        """The owner speaks, and every agent that has something to add answers."""
        text, symbol = str(body.get("text", "")).strip(), str(body.get("symbol", ""))
        if not text or len(text) > _LONGEST:
            raise problem("text", f"write between 1 and {_LONGEST} characters")
        config = self._app.config()
        if not config.ai.connections:
            raise FatalError("Connect an AI first, so that somebody can answer.")
        members = [
            m
            for m in config.team.members
            if m.enabled and (not m.markets or not symbol or symbol in m.markets)
        ]
        self._add(talk.OWNER, text, symbol)
        for member in members:
            self._owes(member.id, 1)
            args = (config, member, symbol)
            threading.Thread(target=self._answer, args=args, daemon=True).start()
        return self.conversation()

    def _owes(self, id: str, change: int) -> None:
        with self._one_at_a_time:
            self._replying[id] = self._replying.get(id, 0) + change

    def _add(self, who: str, text: str, symbol: str, feeling: str = "") -> None:
        with self._one_at_a_time:
            self._app.with_store(lambda _, store: talk.add(store, who, text, symbol, feeling))

    def _answer(self, config: Config, member: TeamMember, symbol: str) -> None:
        def look(_: Config, store: Store) -> tuple[dict[str, Any], list[dict[str, Any]]]:
            rows = store.thoughts(1, symbol)
            return (store.thought(rows[0]["id"]) if rows else None) or {}, talk.lines(store)

        try:
            thought, said = self._app.with_store(look)
            body = thought.get("body", {})
            leads = [one for one in body.get("said", []) if one["role"] == "decide"]
            latest = {
                "outcome": thought.get("outcome"),
                "answer": leads[0]["answer"] if leads else None,
            }
            names = {talk.OWNER: "owner", **{m.id: m.name for m in config.team.members}}
            model = ai.route(ai.preferring(config, member.connection), self._app.secret, "light")
            language = Memory(config.data_dir).language()
            known = body.get("known", {})
            found = talk.reply(model, member, known, latest, said, names, language)
            if found is None:
                return
            if found.says.strip():
                self._add(member.id, found.says.strip()[:600], symbol, found.feeling)
            if found.look_again and member.role == "decide" and self._app.is_running():
                self._app.with_store(lambda _, store: store.set(DECIDE_NOW, True))
        except Exception as exc:
            log.exception("%s could not answer the owner", member.name)
            why = str(exc) if isinstance(exc, FatalError) else "The AI could not answer. Try again."
            self._add(member.id, why, symbol, "worried")
        finally:
            self._owes(member.id, -1)

    def _member(self, raw: Any) -> TeamMember:
        try:
            return TeamMember.model_validate(raw)
        except ValidationError as exc:
            first = exc.errors()[0]
            raise problem(".".join(str(p) for p in first["loc"]), first["msg"]) from exc

    def _model(self, config: Config, member: TeamMember) -> ai.Model:
        task: ai.Task = "light" if member.role == "research" else "trade"
        return ai.route(ai.preferring(config, member.connection), self._app.secret, task)

    def _known(self, id: int) -> tuple[Config, dict[str, Any]]:
        def look(config: Config, store: Store) -> tuple[Config, dict[str, Any]]:
            rows = store.thoughts(1)
            found = store.thought(id or (rows[0]["id"] if rows else 0))
            if found is None:
                raise FatalError("There is no decision yet to try it on. Wait for the next bar.")
            return config, found["body"]["known"]

        found: tuple[Config, dict[str, Any]] = self._app.with_store(look)
        return found

    def attempt(self, body: dict[str, Any]) -> dict[str, Any]:
        """What this agent would have said at the latest bar. Nothing is stored or traded."""
        member = self._member(body.get("member"))
        config, known = self._known(int(number(body, "thought", 0)))
        language = Memory(config.data_dir).language()
        started, model = time.monotonic(), self._model(config, member)
        if member.role == "research":
            found = research(model, member, known, language)
            answer = {"findings": found} if found is not None else None
        else:
            told = Playbook(config.playbook_dir).told()
            verdict = ask(model, member, known, told, language)
            answer = verdict.model_dump() if verdict else None
        return {"answer": answer, "seconds": round(time.monotonic() - started, 1)}

    def measure(self, body: dict[str, Any]) -> dict[str, Any]:
        """Take one part of the evidence away at a time, and see how often the answer changes."""
        id = int(number(body, "id"))
        if id in _measuring:
            raise FatalError("This is already running.")
        config, known = self._known(id)
        lead = next((m for m in config.team.members if m.role == "decide" and m.enabled), None)
        if lead is None:
            raise FatalError("No agent decides right now.")
        _measuring.add(id)
        threading.Thread(target=self._measure, args=(id, config, lead, known), daemon=True).start()
        return {"ok": True}

    def _measure(self, id: int, config: Config, lead: TeamMember, known: dict[str, Any]) -> None:
        try:
            model = self._model(config, lead)

            def actions(facts: dict[str, Any]) -> list[str]:
                found = [ask(model, lead, facts) for _ in range(_ASKED)]
                return [one.action for one in found if one]

            usual = actions(known)
            result: dict[str, Any] = {}
            for part, keys in REMOVED.items():
                if usual and any(known.get(key) for key in keys):
                    without = {k: v for k, v in known.items() if k not in keys}
                    said = actions({**without, "not_available": list(keys)})
                    changed = sum(action != max(usual, key=usual.count) for action in said)
                    result[part] = {"changed": changed, "asked": len(said)}
            # An AI that contradicts itself without any change makes the rest worth less.
            result["itself"] = {
                "changed": len(usual) - max((usual.count(a) for a in usual), default=0),
                "asked": len(usual),
            }
            self._app.with_store(lambda _, store: store.change_thought(id, influence=result))
        except FatalError as exc:
            text = str(exc)
            self._app.with_store(lambda _, store: store.change_thought(id, influence_problem=text))
        finally:
            _measuring.discard(id)
