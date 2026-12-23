"""The automatic parts: trade, learn in the background, draw, survive trouble."""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import replace
from pathlib import Path
from typing import NoReturn

import pytest

from fxwright.backtest import run_backtest
from fxwright.brain.core import Brain, StrategyModel
from fxwright.brokers.sim import SimBroker
from fxwright.config import Config
from fxwright.data.history import History
from fxwright.domain import Account, BrokerError, FatalError
from fxwright.engine import Engine
from fxwright.notify import Notifier
from fxwright.service import Service, SingleInstance, Watchdog
from fxwright.store import Store
from fxwright.synthetic import synthetic_market

QUIET = {"news": {"enabled": False}, "use_global_context": False, "turmoil": {"enabled": False}}


class SwitchableBroker(SimBroker):
    """A simulated broker whose connection or account type can change."""

    down = real = False

    def account(self) -> Account:
        if self.down:
            raise BrokerError("no connection")
        return replace(super().account(), is_demo=not self.real)


def service(config: Config, broker: SimBroker, tmp_path: Path) -> Service:
    config = config.model_copy(update={"data_dir": tmp_path})
    store, history = Store(tmp_path / "x.db"), History(tmp_path / "h.db", "sim")
    return Service(config, broker, store, history, None, Notifier())


def test_unattended_cycle(make_config: Callable[..., Config], tmp_path: Path) -> None:
    """Learns in a separate process, loads the models, trades, and draws, with no human."""
    config = make_config(["ai_forecast", "trend_breakout"], brain=QUIET)
    market = synthetic_market(6_000, trend=0.2, seed=2)
    broker = SimBroker({"EURUSD": market}, config.costs, 10_000)
    bot, times = service(config, broker, tmp_path), broker.timeline()
    broker.set_time(times[5_000])
    bot.tick()
    assert bot.learner._process is not None
    startup = bot.store.get("startup")
    assert [step["name"] for step in startup["steps"]] == [
        "connect",
        "world",
        "markets",
        "prices:EURUSD",
        "learn",
    ]
    assert startup["steps"][3]["facts"]["bars"] > 1_000
    assert [step["ended"] is None for step in startup["steps"]] == [False] * 4 + [True]
    assert not startup["done"]
    deadline = time.monotonic() + 300
    while bot.store.get("learned") is None and time.monotonic() < deadline:
        time.sleep(0.2)
        bot.tick()
    assert bot.brain.model("EURUSD", "ai_forecast") is not None
    startup = bot.store.get("startup")
    assert startup["done"]
    assert len(startup["steps"]) == 5  # the bot went round many times meanwhile
    assert startup["steps"][-1]["facts"]["tested"] == 2
    for now in times[5_001:5_120]:
        broker.set_time(now)
        bot.tick()
        broker.settle()
    assert bot._failures == 0
    assert bot.store.closed_since(0)
    names = {p.name for p in (tmp_path / "charts").iterdir()}
    assert {"learning_EURUSD.png", "outlook_EURUSD.png", "trades"} <= names
    assert list((tmp_path / "charts" / "trades").glob("*.png"))


def test_recovers_from_a_broken_connection(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    config = make_config(brain=QUIET)
    broker = SwitchableBroker({"EURUSD": synthetic_market(2_000)}, config.costs, 1_000)
    broker.set_time(broker.timeline()[900])
    bot = service(config, broker, tmp_path)
    bot.learner._retry_at = float("inf")  # learning has its own test
    broker.down = True
    waits = [bot.tick() for _ in range(8)]
    (step,) = bot.store.get("startup")["steps"]
    assert step["problem"] == "no connection"
    assert waits == sorted(waits)
    assert waits[-1] < config.service.watchdog_seconds
    broker.down = False
    assert bot.tick() == config.service.poll_seconds
    assert bot.store.get("startup")["done"]


def test_missing_history_does_not_interrupt_trading(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    config = make_config(brain=QUIET)
    broker = SimBroker({"EURUSD": synthetic_market(2_000)}, config.costs, 1_000)
    broker.set_time(broker.timeline()[900])
    bot = service(config, broker, tmp_path)

    class NoHistory(History):
        def update(self, *args: object) -> NoReturn:
            raise BrokerError("history unavailable")

    bot.learner._history = NoHistory(":memory:", "sim")
    assert bot.tick() == config.service.poll_seconds
    assert bot._connected
    assert not bot.learner.due(broker.now())


def test_refuses_an_account_of_the_wrong_kind(make_config: Callable[..., Config]) -> None:
    config = make_config()
    broker = SwitchableBroker({"EURUSD": synthetic_market(500)}, config.costs, 1_000)
    broker.set_time(broker.timeline()[400])
    broker.real = True
    engine = Engine(config, broker, Store(":memory:"), Brain(config), lambda _: None)
    with pytest.raises(FatalError, match="real"):
        engine.step()


def test_halting_closes_positions_and_stops_trading(
    make_config: Callable[..., Config], model: Callable[..., StrategyModel]
) -> None:
    config = make_config()
    broker = SimBroker({"EURUSD": synthetic_market(3_000, trend=0.2)}, config.costs, 10_000)
    brain = Brain(config)
    brain.load([model()])
    engine = Engine(config, broker, Store(":memory:"), brain, lambda _: None)
    times = iter(broker.timeline())
    while not broker.positions():
        broker.set_time(next(times))
        engine.step()
    engine.guard.halt("test")
    for _ in range(500):
        broker.set_time(next(times))
        engine.step()
        broker.settle()
        assert not broker.positions()


def test_poor_live_results_suspend_a_strategy(
    make_config: Callable[..., Config], model: Callable[..., StrategyModel]
) -> None:
    class BadRecord(Store):
        def recent_r(self, symbol: str, strategy: str, since: float, limit: int) -> list[float]:
            return [-1.0, -1.0, 1.0, -1.0] * 6

    config = make_config()
    brain = Brain(config)
    brain.load([model()])
    broker = SimBroker({"EURUSD": synthetic_market(500)}, config.costs, 1_000)
    engine = Engine(config, broker, BadRecord(":memory:"), brain, lambda _: None)
    engine.refresh_suspensions()
    assert ("EURUSD", "trend_breakout") in brain.suspended


def test_backtest_respects_risk_limits(make_config: Callable[..., Config]) -> None:
    config = make_config(["mean_reversion"], risk={"max_drawdown_pct": 5})
    data = {"EURUSD": synthetic_market(12_000, trend=0.25, seed=3)}
    first, second = (run_backtest(config, data, 10_000, []) for _ in range(2))
    assert first == second
    assert first.halted
    assert first.max_drawdown < 0.07


def test_only_one_instance_per_data_folder(tmp_path: Path) -> None:
    lock = SingleInstance(tmp_path / "lock")
    with pytest.raises(FatalError, match="already"):
        SingleInstance(tmp_path / "lock")
    lock.release()
    SingleInstance(tmp_path / "lock").release()


def test_watchdog_fires_only_when_the_loop_hangs() -> None:
    fired: list[bool] = []
    dog = Watchdog(0.4, lambda: fired.append(True))
    dog.start()
    for _ in range(8):
        time.sleep(0.1)
        dog.beat()
    assert not fired
    time.sleep(1)
    assert fired
