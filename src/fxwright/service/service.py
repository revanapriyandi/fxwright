"""The 24/7 service: connect, trade, learn, recover. Needs no human while it is healthy."""

from __future__ import annotations

import logging
import os
import threading
import time
from dataclasses import asdict
from typing import Any

from fxwright.ai import Model, Task, preferring, route
from fxwright.brain.advisors import World, build_advisors, build_world
from fxwright.brain.core import Brain
from fxwright.brain.mind import Mind
from fxwright.brokers.base import Broker
from fxwright.config import Config, TeamMember
from fxwright.data.context import GlobalContext
from fxwright.data.history import History
from fxwright.domain import Account, BrokerError, FatalError
from fxwright.duty import NewsWatch
from fxwright.engine import Engine
from fxwright.lessons import recall
from fxwright.live import Live
from fxwright.memory import Memory
from fxwright.notify import Notifier
from fxwright.playbook import Playbook
from fxwright.service.artist import Artist
from fxwright.service.learner import Learner
from fxwright.service.models import load_models
from fxwright.service.process import Watchdog
from fxwright.service.progress import Progress
from fxwright.service.reflector import Reflector
from fxwright.store import Store

log = logging.getLogger(__name__)

DAY = 86_400
_EQUITY_EVERY = 300
_SOON = 0.5  # seconds, while the agents think
_TASK: dict[str, Task] = {"research": "light", "decide": "trade", "second": "trade"}


def _mind(config: Config, broker: Broker, world: World) -> Mind:
    """The same AI as in the interface: one mission, one set of notes, one playbook."""
    memory = Memory(config.data_dir)

    def about(symbol: str) -> dict[str, Any]:
        return {
            "world": world.around(symbol, broker.now()),
            "mission": config.agent.mission,
            "your_notes": memory.get("notes"),
        }

    wait = config.brain.llm.timeout_seconds

    def connect(member: TeamMember) -> Model:
        return route(
            preferring(config, member.connection), os.environ.get, _TASK[member.role], wait
        )

    return Mind(
        lambda: route(config, os.environ.get, "trade", wait),
        about,
        Playbook(config.playbook_dir).told,
        memory.language,
        config.team.members,
        connect,
        Live(config.data_dir),
    )


class Service:
    def __init__(
        self,
        config: Config,
        broker: Broker,
        store: Store,
        history: History,
        context: GlobalContext | None,
        notify: Notifier,
    ) -> None:
        self.config, self.broker, self.store, self.notify = config, broker, store, notify
        self.context = context
        world = build_world(
            config,
            lambda: self.brain.context,
            lambda symbol, strategy: recall(store, symbol, strategy),
        )
        self.brain = Brain(config, build_advisors(config, world))
        has_ai = any(one.enabled for one in config.ai.connections)
        light = lambda: route(config, os.environ.get, "light")  # noqa: E731
        self.reflector = Reflector(store, light if has_ai else None)
        self.artist = Artist(config, broker, store, self.brain, notify)
        mind = _mind(config, broker, world) if config.is_led_by_ai else None
        self.engine = Engine(config, broker, store, self.brain, notify, self.artist.outlook, mind)
        symbols = [m.symbol for m in config.markets]
        self.news = NewsWatch(mind, symbols, self.engine.news_for) if mind else None
        self.progress = Progress(store)
        self.learner = Learner(config, store, history, notify)
        self.watchdog = Watchdog(config.service.watchdog_seconds)
        self.stop = threading.Event()
        self._connected = self._drawn = False
        self._failures = 0
        self._equity_at = 0.0

    def run(self) -> None:
        # Models learned under another configuration are not evidence for this one.
        learned = self.store.get("learned")
        if learned and learned["fingerprint"] == self.learner.fingerprint:
            self.brain.load(load_models(self.store))
            self.engine.refresh_suspensions()
        self.engine.refresh_voices()
        self.store.delete("learning")  # a learning run does not outlive the bot
        if self.context:
            self.brain.context = self.context.table  # cached copy until the first refresh
        self.watchdog.start()
        if self.news:
            self.news.start()
        self.notify(f"FXWright started in {self.config.mode} mode")
        try:
            while not self.stop.is_set():
                self.stop.wait(self.tick())
        finally:
            if self.news:
                self.news.stop.set()
            self.broker.close()
            self.notify("FXWright stopped; open positions keep their SL/TP at the broker")

    def tick(self) -> float:
        """One iteration. Returns how many seconds to wait before the next one."""
        self.watchdog.beat()
        try:
            if not self._connected:
                self.progress.step("connect")
                self.broker.connect()
                self._connected = True
            self.progress.step("world")
            self._refresh_context()
            self.progress.step("markets", symbols=[m.symbol for m in self.config.markets])
            account = self.engine.step()
            if not self._drawn:  # otherwise the first picture takes until the next bar
                self._drawn = True
                self.artist.all_outlooks()
            self._learn()
            self._housekeeping(account)
            if not self.learner.is_busy:
                self.progress.finish()
            self.reflector.tick(self.broker.now())
        except FatalError:
            raise
        except Exception as exc:
            self._failures += 1
            log.exception("Step failed (%d in a row)", self._failures)
            self.progress.trouble(str(exc))
            if self._failures == 3:
                self.notify(f"Trouble, reconnecting automatically: {exc}")
                did = "Tries again by itself. Stops and targets are stored at the broker."
                self.store.log_incident(time.time(), "connection", "", str(exc)[:300], did)
            self._connected = False
            try:
                self.broker.close()
            except Exception:
                log.exception("Disconnecting failed")
            # Stay well under the watchdog limit: waiting is not hanging.
            return min(5 * 2 ** min(self._failures, 6), self.config.service.watchdog_seconds / 2)
        if self._failures >= 3:
            self.notify("Connection recovered")
            did = "Compared the journal with the account before anything new opened."
            self.store.log_incident(time.time(), "connection", "", "the connection is back", did)
        self._failures = 0
        return _SOON if self.engine.is_waiting else self.config.service.poll_seconds

    def _refresh_context(self) -> None:
        if self.context:
            self.context.refresh(self.broker.now())
            self.brain.context = self.context.table
            self.watchdog.beat()

    def _learn(self) -> None:
        now = self.broker.now()
        models = self.learner.poll(now)
        if models is not None:
            self.progress.result(passed=sum(m.qualified for m in models), tested=len(models))
            self.brain.load(models)
            self.brain.suspended.clear()
            self.artist.learning(models)
            self.artist.all_outlooks()
        if self.learner.due(now):
            try:
                self.learner.start(
                    self.broker, self.brain.context, now, self._fetched, self.watchdog.beat
                )
                self.progress.step("learn")
            except BrokerError as exc:  # missing history must not interrupt trading
                self.learner.postpone(now, str(exc))

    def _fetched(self, symbol: str, bars: int | None) -> None:
        """Before and after the prices of a market arrive, which can take a minute each."""
        self.watchdog.beat()
        if bars is None:
            self.progress.step(f"prices:{symbol}", symbol=symbol)
        else:
            self.progress.result(bars=bars)

    def _quotes(self) -> dict[str, dict[str, float]]:
        ticks = {m.symbol: self.broker.tick(m.symbol) for m in self.config.markets}
        return {name: {"bid": t.bid, "ask": t.ask} for name, t in ticks.items() if t}

    def _housekeeping(self, account: Account) -> None:
        now, guard = self.broker.now(), self.engine.guard
        self.store.set(
            "heartbeat",
            {
                "time": now,
                "mode": self.config.mode,
                "equity": account.equity,
                "balance": account.balance,
                "margin_free": account.margin_free,
                "currency": account.currency,
                "server": account.server,
                "login": account.login,
                "ping_ms": account.ping_ms,
                "positions": [asdict(p) for p in self.broker.positions()],
                "suspended": sorted(self.brain.suspended),
                "quotes": self._quotes(),
            },
        )
        if now - self._equity_at >= _EQUITY_EVERY:
            self._equity_at = now
            self.store.log_equity(now, account.equity, account.balance)
        day = guard.day_key(now, self.config.service.summary_hour)
        last = self.store.get("summary_day")
        if last == day:
            return
        self.store.set("summary_day", day)
        if last is None:
            return
        self.store.prune(now - 90 * DAY)
        trades = self.store.closed_since(now - DAY)
        pnl = sum(row["pnl"] for row in trades)
        state = f"halted: {guard.halted}" if guard.halted else "running"
        self.notify(
            f"Daily summary {day}: {len(trades)} trades, {pnl:+.2f} {account.currency}, "
            f"equity {account.equity:.2f}, {state}"
        )
