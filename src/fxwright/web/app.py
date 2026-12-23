"""What the interface can do, independent of HTTP."""

from __future__ import annotations

import os
import re
import tempfile
import threading
import time
from collections.abc import Callable
from dataclasses import asdict
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from fxwright import __version__, ai
from fxwright.ai.elsewhere import Elsewhere
from fxwright.brokers.mt5 import discover
from fxwright.config import AIConnection, Config, read_config, read_env
from fxwright.data.history import History
from fxwright.data.news import CALENDAR_FILE, Calendar, Headline, Headlines
from fxwright.domain import TIMEFRAMES, FatalError, SymbolSpec
from fxwright.engine import DECIDE_NOW
from fxwright.jev import Jev, check, connect
from fxwright.memory import Memory
from fxwright.notify import Notifier
from fxwright.packages import PACKAGES, installed
from fxwright.playbook import Playbook
from fxwright.risk import RiskGuard, size_position
from fxwright.service import price_source
from fxwright.store import Store
from fxwright.web import cleanup, lab, settings, views
from fxwright.web.agent import Agent
from fxwright.web.alerts import Alerts
from fxwright.web.auth import PASSWORD, Sessions
from fxwright.web.bot import Bot
from fxwright.web.budget import Budgets
from fxwright.web.costs import Costs
from fxwright.web.feed import Feed
from fxwright.web.inputs import number, problem
from fxwright.web.insight import Insights
from fxwright.web.jobs import Jobs
from fxwright.web.marker import Marker
from fxwright.web.planner import plan
from fxwright.web.process import is_locked, open_store
from fxwright.web.reader import Reader
from fxwright.web.screen import Screen
from fxwright.web.strength import Strength
from fxwright.web.team import TeamDesk
from fxwright.web.trading import Trading

YEAR = 365 * 86_400
_MOST_MODELS = 60


class App:
    """Shared by all requests, which run in parallel threads."""

    def __init__(self, config_path: Path) -> None:
        self.path = config_path
        self.bot: Bot = Bot(config_path)
        self.jobs: Jobs = Jobs(config_path)
        self.sessions = Sessions(lambda: self.secret(PASSWORD))
        self._calendars: dict[str, Calendar] = {}
        self._calendar_guard = threading.Lock()
        self._headlines: Headlines | None = None
        self._headline_urls: list[str] = []
        self._libraries = {
            "articles": Headlines(["https://www.mql5.com/en/articles/rss"], every=3600, age=YEAR),
            "code": Headlines(["https://www.mql5.com/en/code/rss"], every=3600, age=YEAR),
        }
        self.feed = Feed(self.config)
        self.trading: Trading = Trading(self.feed, self.config)
        self.alerts: Alerts = Alerts(
            self.feed, lambda: self.config().data_dir / "alerts.json", self._alerted
        )
        self.budgets = Budgets(self.config, self.secret)
        self.strength = Strength(self.feed)
        self.costs = Costs(self.feed)
        self.agent: Agent = Agent(self)
        self.reader = Reader(self._headline, self.config, self.light_model)
        self.insights = Insights(self.light_model)
        self._marker = Marker(self._jev)
        self._catalog = ai.Catalog()
        self.screen = Screen()
        self.team: TeamDesk = TeamDesk(self)

    def secret(self, name: str) -> str | None:
        return os.environ.get(name) or read_env(self.path.parent / ".env").get(name) or None

    def model(self, task: ai.Task = "agent") -> ai.Model:
        """Whichever AI should do this kind of work right now."""
        return ai.route(self.config(), self.secret, task)

    def light_model(self) -> ai.Model:
        return self.model("light")

    def has_ai(self) -> bool:
        return ai.is_ready(self.config(), self.secret)

    def ai_health(self) -> dict[str, Any]:
        return ai.health_of(self.config()).report()

    def _draft_keys(self, body: dict[str, Any]) -> tuple[AIConnection, ai.Keys]:
        """A connection as it stands in the form, with keys that are not saved yet."""
        given = settings.clean_secrets(body.get("secrets") or {})
        try:
            one = AIConnection.model_validate(body.get("connection"))
        except ValidationError as exc:
            raise problem("connection", exc.errors()[0]["msg"]) from exc
        folder = self.path.parent.resolve() / "data"
        return one, ai.Keys(lambda name: given.get(name) or self.secret(name), folder)

    def models(self, body: dict[str, Any]) -> list[dict[str, Any]]:
        one, keys = self._draft_keys(body)
        return self._catalog.search(one, keys, str(body.get("search", ""))[:100])[:_MOST_MODELS]

    def check_ai(self, body: dict[str, Any]) -> dict[str, Any]:
        """Try one connection, and give it a new chance when it works."""
        one, keys = self._draft_keys(body)
        try:
            text = keys.connect(one, 30).check()
        except FatalError as exc:
            return {"ok": False, "text": str(exc)}
        if self.path.exists():
            ai.health_of(self.config()).forgive(one.id)
            self.budgets.forget()
        return {"ok": True, "text": text}

    def config(self) -> Config:
        return read_config(self.path)

    def is_running(self) -> bool:
        return bool(self.state()["status"]["bot"]["running"])

    def playbook(self) -> Playbook:
        try:
            return Playbook(self.config().playbook_dir)
        except FatalError:  # not set up yet
            return Playbook(self.path.parent.resolve() / "playbook")

    def plan(self, body: dict[str, Any]) -> dict[str, Any]:
        """Settings proposed by the AI, for a draft that is not saved yet."""
        draft = settings.validate(body.get("config"))
        given = settings.clean_secrets(body.get("secrets") or {})
        if not draft.data_dir.is_absolute():
            draft = draft.model_copy(update={"data_dir": self.path.parent.resolve() / "data"})

        def connect() -> ai.Model:
            return ai.route(draft, lambda name: given.get(name) or self.secret(name), "agent")

        return plan(draft, connect if body.get("ai") else None, body)

    def stored(self) -> dict[str, Any]:
        return cleanup.stored(self.path, self.config())

    def erase(self, body: dict[str, Any]) -> dict[str, Any]:
        if any(job["running"] for job in self.jobs.state.values()):
            raise FatalError("Wait until the running test has finished.")
        parts = body.get("parts")
        self.feed.close()
        cleanup.erase(self.path, self.config(), parts if isinstance(parts, list) else [])
        self.agent.forget()
        return {"configured": self.path.exists()}

    def with_store(self, use: Callable[[Config, Store], Any]) -> Any:
        config = self.config()
        store = open_store(config)
        try:
            return use(config, store)
        finally:
            store.close()

    # --- reading ---
    def state(self) -> dict[str, Any]:
        answer: dict[str, Any] = {
            "version": __version__,
            "configured": self.path.exists(),
            "problem": None,
            "jobs": self.jobs.state,
            "sign_in": self._sign_in_note(),
            "status": None,
        }
        if self.path.exists():
            try:
                answer["status"] = self.with_store(self._status)
            except FatalError as exc:  # config.yaml was edited by hand and is broken
                answer["problem"] = str(exc)
        return answer

    def _elsewhere(self) -> Elsewhere | None:
        """The sign-in that waits for the owner on another device, when there is one."""
        is_running = self.jobs.state.get("ai", {}).get("running")
        return Elsewhere(self.path.parent / "data") if is_running else None

    def _sign_in_note(self) -> dict[str, Any] | None:
        waiting = self._elsewhere()
        return waiting.note() if waiting else None

    def _leave_sign_in(self) -> None:
        """A new sign-in takes the place of one that nobody finished."""
        for _ in range(50):
            waiting = self._elsewhere()
            if waiting is None:
                return
            waiting.cancel()
            time.sleep(0.2)

    def signed_in(self, code: str, state: str = "") -> dict[str, bool]:
        """Hands over what the sign-in page gave. The waiting process checks it."""
        waiting = self._elsewhere()
        if waiting is None or waiting.note() is None:
            raise FatalError("No sign-in is waiting. Start it again.")
        if not code.strip() or len(code) > 4000 or any(ord(c) < 32 for c in code.strip()):
            raise problem("code", "enter the code from the sign-in page")
        waiting.answer({"code": code.strip(), "state": state})
        return {"ok": True}

    def _status(self, config: Config, store: Store) -> dict[str, Any]:
        process, beat = store.get("process") or {}, store.get("heartbeat") or {}
        started = process.get("started", 0)
        is_alive = is_locked(config) and bool(started) and not process.get("ended")
        is_fresh = beat.get("time", 0) >= started
        bot = {
            "running": is_alive and is_fresh,
            "starting": (is_alive and not is_fresh) or (self.bot.is_starting and not is_alive),
            "stopping": is_alive and (store.get("stop") or 0) > started,
            "since": started,
            "error": self.bot.error or process.get("error"),
            "steps": _steps(store, started) if is_alive else None,
        }
        return {"bot": bot, **views.overview(config, store)}

    def headlines(self) -> list[dict[str, Any]]:
        urls, now = self.config().brain.llm.headline_feeds, time.time()
        with self._calendar_guard:
            if self._headlines is None or self._headline_urls != urls:
                self._headlines = Headlines(urls, every=300)
                self._headline_urls = urls
            found = self._headlines.items(now)
        chances = self._marker.chances(h.title for h in found)
        return [{**h._asdict(), "chance": chances[h.title]} for h in found]

    def _jev(self) -> Jev | None:
        config = self.config().brain.jev
        return connect(config.route, 20, self.secret) if config.enabled else None

    def _headline(self, link: str) -> Headline | None:
        """A link somebody wants to open must come from one of the lists."""
        with self._calendar_guard:
            sources = [s for s in (self._headlines, *self._libraries.values()) if s]
            items = (item for source in sources for item in source.items(time.time()))
            return next((item for item in items if link and item.link == link), None)

    def terminals(self) -> dict[str, Any]:
        """MetaTrader 5 on this computer, for the offer to connect."""
        return {
            "supported": discover.is_supported(),
            "connector": installed()["mt5"],
            "remote": self.screen.is_there,
            "terminals": [asdict(terminal) for terminal in discover.find_terminals()],
        }

    def show_terminal(self) -> dict[str, bool]:
        self.screen.show_window(self.config().broker.terminal_path)
        return {"ok": True}

    def settings(self) -> dict[str, Any]:
        try:
            config = self.config()
        except FatalError:
            config = None
        return settings.describe(self.path, config)

    def events(self) -> dict[str, Any]:
        config, now = self.config(), time.time()
        news, cache = config.brain.news, config.data_dir / CALENDAR_FILE
        with self._calendar_guard:
            calendar = self._calendars.setdefault(news.url, Calendar(news.url, cache))
            calendar.refresh(now)  # limits itself to a few downloads per day
            return views.events(config, calendar, now)

    # --- changing ---
    def control(self, body: dict[str, Any]) -> Any:
        action = body.get("action")
        if action == "start":
            self.bot.start()
        elif action == "stop":
            self.bot.stop()
        elif action in ("halt", "resume"):
            self.with_store(lambda config, store: _set_halt(config, store, action == "halt"))
        elif action == "learn":
            self.with_store(self._learn)
        elif action == "decide":
            if not self.is_running():
                raise FatalError("The bot is switched off. Start it first.")
            self.with_store(lambda _, store: store.set(DECIDE_NOW, True))
        else:
            raise problem("action", "unknown action")
        return self.state()

    def _learn(self, config: Config, store: Store) -> None:
        if is_locked(config):
            store.set("learn_request", True)  # the bot learns next to its trading
        else:
            self.jobs.start("learn")

    def save(self, body: dict[str, Any]) -> Any:
        after = settings.validate(body.get("config"))
        try:
            before = self.config()
        except FatalError:
            before = None
        if before and _kind(after) != _kind(before) and is_locked(before):
            raise FatalError("Stop the bot before switching to another kind of account.")
        saved = settings.save(self.path, body.get("config"), body.get("secrets"))
        if language := body.get("language"):  # the AI writes its reasons in it
            Memory(saved.data_dir).set("language", str(language))
        return self.settings()

    def start_job(self, body: dict[str, Any]) -> Any:
        name = body.get("name")
        if name == "probe":
            self._probe(body)
        elif name == "backtest":
            balance = number(body, "balance")
            if not 1 <= balance <= 1e9:
                raise problem("balance", "must be between 1 and 1,000,000,000")
            self.jobs.start("backtest", "--balance", str(balance))
        elif name == "add":  # needed before there is a config.yaml
            if body.get("package") not in PACKAGES:
                raise problem("package", "unknown package")
            self.jobs.start_draft("add", {}, {}, body["package"])
        elif name == "ai":
            self._ai(body)
        elif name == "verify":
            self._verify(body)
        elif name == "research":  # without a rule, the AI writes an idea down
            rule = body.get("rule")
            again = ("--final", str(lab.file_of(self.config(), str(rule)))) if rule else ()
            self.jobs.start("research", *again)
        elif name in ("doctor", "practice", "trial"):
            self.jobs.start(str(name))
        else:
            raise problem("name", "unknown job")
        return self.jobs.state

    def _probe(self, body: dict[str, Any]) -> None:
        """Test a connection before its settings are saved. Secrets travel by environment."""
        market = {"symbol": "EURUSD", "strategies": ["trend_breakout"]}
        draft = {"broker": body.get("broker") or {}, "markets": [market]}
        settings.validate(draft)
        known = read_env(self.path.parent / ".env")
        given = settings.clean_secrets(body.get("secrets") or {})
        self.jobs.start_draft("probe", draft, {**known, **given})

    def _verify(self, body: dict[str, Any]) -> None:
        """Every check of the setup, before anything is saved or started."""
        draft = settings.validate(body.get("config")).model_dump(mode="json")
        given = settings.clean_secrets(body.get("secrets") or {})
        known = read_env(self.path.parent / ".env")
        folder = str(self.path.parent.resolve() / "data")  # holds the sign-ins of the AIs
        self.jobs.start_draft("verify", {**draft, "data_dir": folder}, {**known, **given})

    def _ai(self, body: dict[str, Any]) -> None:
        provider, account = body.get("provider"), int(number(body, "account", 1))
        if provider not in ("codex", "openrouter") or not 1 <= account <= 9:
            raise problem("provider", "unknown provider")
        origin = str(body.get("origin", "http://localhost:8787"))
        if not re.fullmatch(r"https://[a-z0-9.-]{1,200}|http://localhost:\d{2,5}", origin):
            raise problem("origin", "must be the address of the interface")
        self._leave_sign_in()
        self.jobs.start("ai", "login", provider, "--account", str(account), "--origin", origin)

    def check_jev(self, body: dict[str, Any]) -> dict[str, Any]:
        """Try a key and a route before they are saved."""
        config = settings.validate(body.get("config"))
        given = settings.clean_secrets(body.get("secrets") or {})
        ok, text = check(config.brain.jev.route, lambda name: given.get(name) or self.secret(name))
        return {"ok": ok, "text": text}

    # --- tools ---
    def size(self, body: dict[str, Any]) -> Any:
        """The calculator uses the very function that sizes real orders."""
        config = self.config()
        target, cap = number(body, "risk_pct"), number(body, "max_risk_pct")
        if not 0 < target <= 5:
            raise problem("risk_pct", "must be above 0 and at most 5")
        rules = {"risk_per_trade_pct": target, "max_risk_per_trade_pct": max(cap, target)}
        try:
            size = size_position(
                SymbolSpec(**body["spec"]),
                number(body, "equity"),
                number(body, "stop_distance"),
                1.0,
                config.risk.model_copy(update=rules),
                config.costs.commission_per_lot,
            )
        except (KeyError, TypeError, ZeroDivisionError) as exc:
            raise problem("spec", "incomplete contract rules") from exc
        return {"volume": size.volume, "risk_money": size.risk_money, "reason": size.reason}

    def _alerted(self, text: str) -> None:
        self.tell(text)
        self.agent.notice(f"price alert, {text}")

    def tell(self, text: str) -> bool:
        """A message to the owner's phone, when Telegram is set up."""
        token = self.secret("FXWRIGHT_TELEGRAM_TOKEN")
        chat = self.secret("FXWRIGHT_TELEGRAM_CHAT_ID")
        if not (token and chat):
            return False
        try:
            Notifier(token, chat).send(text)
        except OSError:
            return False
        return True

    def inform(self, text: str) -> None:
        self.tell(text)

    def library(self, name: str) -> list[dict[str, Any]]:
        """Articles and free programs of the MQL5 community, as MetaTrader 5 lists them."""
        if name not in self._libraries:
            raise problem("name", "unknown source")
        with self._calendar_guard:
            return [h._asdict() for h in self._libraries[name].items(time.time())]

    def telegram(self) -> Any:
        token = self.secret("FXWRIGHT_TELEGRAM_TOKEN")
        chat = self.secret("FXWRIGHT_TELEGRAM_CHAT_ID")
        if not (token and chat):
            raise FatalError("Save the Telegram token and chat ID first.")
        try:
            Notifier(token, chat).send("FXWright: this is a test message.")
        except OSError as exc:  # its text may contain the token, so only the type is shown
            raise FatalError(f"Telegram refused the message ({type(exc).__name__}).") from exc
        return {"sent": True}

    def import_csv(self, symbol: str, timeframe: str, content: bytes) -> Any:
        config = self.config()
        if timeframe not in TIMEFRAMES or symbol not in {m.symbol for m in config.markets}:
            raise problem("symbol", "choose one of your markets")
        with tempfile.TemporaryDirectory(prefix="fxwright-") as folder:
            file = Path(folder) / "prices.csv"
            file.write_bytes(content)
            history = History(config.data_dir / "history.db", price_source(config))
            try:
                return {"count": history.import_csv(symbol, timeframe, file)}
            finally:
                history.close()


def _set_halt(config: Config, store: Store, halt: bool) -> None:
    guard = RiskGuard(config.risk, store)
    if halt:
        guard.halt("stopped by the owner")
    else:
        guard.resume()


def _kind(config: Config) -> tuple[str, str]:
    return config.mode, config.broker.type


def _steps(store: Store, started: float) -> list[dict[str, Any]] | None:
    """The steps of this start, or None once it is over."""
    startup = store.get("startup") or {}
    steps: list[dict[str, Any]] = startup.get("steps", [])
    if startup.get("done") or not steps or steps[0]["started"] < started:
        return None
    return steps
