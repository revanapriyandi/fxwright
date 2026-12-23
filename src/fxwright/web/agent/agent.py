"""The agent at work: talking, waking up for its mission, and asking for approval."""

from __future__ import annotations

import json
import logging
import threading
import time
import uuid
from functools import partial
from typing import TYPE_CHECKING, Any

from fxwright.ai import Call, Result, Results, Turn, User
from fxwright.config import AgentConfig, Config
from fxwright.domain import BrokerError, FatalError
from fxwright.intent import STRATEGY, mandate, record
from fxwright.lessons import recall
from fxwright.memory import Memory
from fxwright.risk import weekend_near
from fxwright.store import Store
from fxwright.web.agent import orders
from fxwright.web.agent.prompt import SYSTEM, opening, waking
from fxwright.web.agent.tool import Tool
from fxwright.web.agent.tools import SCHEMAS, TOOLS
from fxwright.web.inputs import Invalid, problem

if TYPE_CHECKING:
    from fxwright.web.app import App

log = logging.getLogger(__name__)
_MOST_STEPS, _MOST_RESULT = 20, 40_000
_WAIT_FOR_OWNER = 600.0
_LONGEST_TEXT, _MOST_SHOWN = 4000, 400
_LOOK_EVERY = 5.0
_TALK_LASTS = 1800.0  # after this, the next time starts with a clean table
_LANGUAGES = ("en", "id")
_PROPOSAL = "proposal:"
_TEAM_ONLY = (
    "Only the team of agents opens positions by itself. Use control_bot with `decide` to have it "
    "decide right now."
)
_PROPOSAL_LASTS = 900.0


class Agent:
    def __init__(self, app: App) -> None:
        self._app = app
        self._guard = threading.Lock()
        self._answered = threading.Condition(self._guard)
        self._woke = self._spoken = time.time()
        self._reason = ""  # to wake up before it is time
        self._is_alone = False  # nobody asked for the current work
        self._reset()

    @property
    def _memory(self) -> Memory:
        return Memory(self._app.config().data_dir)

    def _reset(self) -> None:
        self._id = uuid.uuid4().hex  # a cleared conversation must not be continued by its thread
        self._messages: list[Turn] = []
        self._by = ""  # the connection that answered last
        self._shown: list[dict[str, Any]] = []  # as the screen shows them
        self._answers: dict[str, bool] = {}
        self._busy = False

    def forget(self) -> None:
        with self._answered:
            self._reset()
            self._answered.notify_all()

    # --- for the screen ---
    def state(self) -> dict[str, Any]:
        with self._guard:
            shown, busy = [dict(item) for item in self._shown], self._busy
        config = self._app.config().agent
        return {
            "ready": self._app.has_ai(),
            "by": self._by,
            "permission": config.permission,
            **self._app.with_store(self._standing),
            "mission": config.mission,
            "next_wake": self._next_wake(config),
            "notes": self._memory.get("notes"),
            "busy": busy,
            "items": shown,
        }

    @staticmethod
    def _standing(config: Config, store: Store) -> dict[str, Any]:
        """Its record, and why it asks although it may act alone."""
        return {"record": record(store), "held": mandate(config).why or None}

    def act(self, body: dict[str, Any]) -> dict[str, Any]:
        action = body.get("action")
        if action == "say":
            self._say(str(body.get("text", "")).strip()[:_LONGEST_TEXT], body.get("language"))
        elif action == "answer":
            with self._answered:
                self._answers[str(body.get("id"))] = body.get("yes") is True
                self._answered.notify_all()
        elif action == "wake":
            self._start(waking("the owner asked for it", self._language()), "wake", "", True)
        elif action == "permit":
            self._permit(body.get("permission"), body.get("accept_live_risk") is True)
        elif action == "clear":
            self.forget()
        else:
            raise problem("action", "unknown action")
        return self.state()

    def _say(self, text: str, language: Any) -> None:
        if not text:
            raise problem("text", "write something first")
        if language in _LANGUAGES and language != self._memory.get("language"):
            self._memory.set("language", language)
        self._start(text, "user", text, False)
        self._spoken = time.time()

    def _permit(self, permission: Any, accepts: bool) -> None:
        raw = self._app.config().model_dump(mode="json")
        raw["agent"] |= {"permission": permission, "accept_live_risk": accepts}
        self._app.save({"config": raw})

    def _language(self) -> str:
        return self._memory.language()

    def save_notes(self, text: str) -> dict[str, bool]:
        self._memory.set("notes", text)
        return {"saved": True}

    def _start(self, told: str, kind: str, shown: str, alone: bool) -> None:
        known = {
            "mission": self._app.config().agent.mission,
            "your_notes": self._memory.get("notes"),
            **self._app.with_store(_experience),
        }
        with self._guard:
            if self._busy:
                raise FatalError("The agent is still working on the last task.")
            self._busy, self._is_alone, self._woke = True, alone, time.time()
            if time.time() - self._spoken > _TALK_LASTS:
                self._messages = []  # what matters is in the notes, and old talk costs money
            content = told if self._messages else opening(told, known)
            self._messages.append(User(content))
            entry = {"id": uuid.uuid4().hex, "kind": kind, "text": shown, "time": time.time()}
            self._shown = [*self._shown, entry][-_MOST_SHOWN:]
            conversation = self._id
        threading.Thread(target=self._run, args=(conversation,), daemon=True).start()

    # --- waking up by itself ---
    def _next_wake(self, config: AgentConfig) -> float | None:
        is_on = config.mission and config.wake_minutes
        return self._woke + config.wake_minutes * 60 if is_on else None

    def notice(self, what: str) -> None:
        """Something happened that the mission may be waiting for."""
        self._reason = what

    def watch(self) -> None:
        while True:
            time.sleep(_LOOK_EVERY)
            try:
                self.take_proposals(time.time())
                self.look(time.time())
            except FatalError as exc:
                log.debug("The agent stays asleep: %s", exc)
            except Exception:
                log.exception("Waking the agent failed")

    def take_proposals(self, now: float) -> None:
        """Trades that were decided on at the close of a bar and need the owner's yes."""
        for symbol in [market.symbol for market in self._app.config().markets]:
            found = self._app.with_store(partial(_take, _PROPOSAL + symbol))
            if not found or now - found["time"] > _PROPOSAL_LASTS:
                continue
            keys = ("symbol", "side", "share", "reason")
            given = {key: found[key] for key in keys}
            given |= {"sl": found["stop"], "tp": found["target"]}
            call = Call("", "place_order", given)
            threading.Thread(target=self._call, args=(self._id, call), daemon=True).start()
            self._app.tell(f"The AI proposes a trade in {symbol}. Open FXWright to decide.")

    def look(self, now: float) -> None:
        """Start the next round when it is due. Forex sleeps at the weekend, and so does it."""
        due = self._next_wake(self._app.config().agent)
        if due is None or self._busy or weekend_near(now):
            self._reason = "" if due is None else self._reason
            return
        if now < due and not self._reason:
            return
        if not self._app.has_ai() or not self._app.is_running():
            return  # one switch for everything: a stopped bot does not think either
        reason, self._reason = self._reason or "the usual look", ""
        self._start(waking(reason, self._language()), "wake", reason, True)

    def _show(self, conversation: str, **item: Any) -> dict[str, Any]:
        entry = {"id": uuid.uuid4().hex, "time": time.time(), **item}
        with self._guard:
            if self._id == conversation:
                self._shown.append(entry)
        return entry

    # --- the work ---
    def _run(self, conversation: str) -> None:
        try:
            self._converse(conversation)
        except Exception as exc:
            log.warning("The agent failed: %s", exc)
            text = str(exc) if isinstance(exc, FatalError) else f"{type(exc).__name__}"
            self._show(conversation, kind="error", text=text)
            self._forget_unanswered(conversation)
        finally:
            with self._guard:
                if self._id == conversation:
                    self._busy = False

    def _forget_unanswered(self, conversation: str) -> None:
        """A question or a tool call without its answer would block the next question."""
        with self._guard:
            if self._id != conversation:
                return
            while self._messages and not isinstance(self._messages[-1], User):
                self._messages.pop()
            if self._messages:
                self._messages.pop()

    def _converse(self, conversation: str) -> None:
        model, system = self._app.model(), SYSTEM + self._app.playbook().told()
        for _ in range(_MOST_STEPS):
            with self._guard:
                if self._id != conversation:
                    return
                messages = list(self._messages)
            reply = model.turn(system, SCHEMAS, messages)
            if reply.refused:
                raise FatalError("The AI declined to answer this.")
            with self._guard:
                if self._id != conversation:
                    return
                self._messages.append(reply)
                self._by = reply.by
            for text in reply.texts:
                self._show(conversation, kind="text", text=text)
            if not reply.calls:
                return
            done = [Result(call.id, *self._call(conversation, call)) for call in reply.calls]
            with self._guard:
                if self._id == conversation:
                    self._messages.append(Results(done))
        raise FatalError("The agent needed too many steps. Ask for something smaller.")

    def _call(self, conversation: str, call: Call) -> tuple[str, bool]:
        """Run one tool. Whatever goes wrong becomes an answer that the model can react to."""
        tool = TOOLS.get(call.name)
        if tool is None or call.input is None:
            return "Unknown tool." if tool is None else "The input is not a JSON object.", True
        item = self._show(
            conversation, kind=tool.kind, tool=call.name, input=call.input, state="working"
        )
        try:
            if tool.kind == "act":
                if self._app.config().agent.permission == "look":
                    raise FatalError("The owner lets the agent look, but not act.")
                if call.name == "place_order" and call.id and self._leaves_it_to_the_team():
                    raise FatalError(_TEAM_ONLY)
                if (problem_text := self._review(call.name, call.input, item)) is not None:
                    raise FatalError(problem_text)
                if not self._is_approved(conversation, tool, item):
                    self._mark(item, state="declined")
                    return "The owner declined this.", False
            done = tool.run(self._app, call.input)
        except (FatalError, BrokerError, Invalid, KeyError, TypeError, ValueError) as exc:
            text = (
                "; ".join(e["message"] for e in exc.errors)
                if isinstance(exc, Invalid)
                else str(exc)
            )
            self._mark(item, state="failed", text=text)
            return text or type(exc).__name__, True
        self._mark(item, state="done")
        return json.dumps(done, default=str, ensure_ascii=False)[:_MOST_RESULT], False

    def _leaves_it_to_the_team(self) -> bool:
        """Awake by itself it opens nothing: there is one journal, and one place that decides."""
        return self._is_alone and self._app.config().is_led_by_ai

    def _review(self, name: str, given: dict[str, Any], item: dict[str, Any]) -> str | None:
        """Known before the owner is asked, and checked again when it is carried out."""
        if name != "place_order":
            return None
        found = orders.review(self._app, given)
        self._mark(item, check=found)
        return str(found["refused"]) or None

    def _is_approved(self, conversation: str, tool: Tool, item: dict[str, Any]) -> bool:
        if self._works_alone(tool, item["input"]):
            return True
        self._mark(item, state="waiting")
        if self._is_alone:
            self._app.tell("The agent waits for your approval. Open FXWright to decide.")
        deadline = time.monotonic() + _WAIT_FOR_OWNER
        with self._answered:
            while item["id"] not in self._answers:
                left = deadline - time.monotonic()
                if left <= 0 or self._id != conversation:
                    return False
                self._answered.wait(left)
            return self._answers.pop(item["id"])

    def _works_alone(self, tool: Tool, given: dict[str, Any]) -> bool:
        if tool.always_ask or mandate(self._app.config()).may != "act":
            return False
        return "ticket" not in given or orders.is_own(self._app, given)

    def _mark(self, item: dict[str, Any], **changes: Any) -> None:
        with self._guard:
            item.update(changes)


def _experience(_: Config, store: Store) -> dict[str, Any]:
    """What it learned from its own trades, for the next ones."""
    found, lessons = record(store), recall(store, "", STRATEGY)
    if not found["trades"]:
        return {}
    return {"your_record_in_multiples_of_risk": found, "lessons_from_earlier_trades": lessons}


def _take(key: str, _: Config, store: Store) -> dict[str, Any] | None:
    found = store.get(key)
    if found:
        store.delete(key)
    return dict(found) if found else None
