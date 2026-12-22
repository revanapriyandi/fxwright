from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

import pytest

from fxwright.brokers.practice import PracticeBroker
from fxwright.config import Config
from fxwright.domain import FatalError, Order
from fxwright.practice import fill
from fxwright.store import Store

NOON = 1_797_940_800.0  # Tuesday, 22 December 2026, 12:00 UTC
HOUR = 3600
QUIET = {"news": {"enabled": False}, "use_global_context": False, "turmoil": {"enabled": False}}


def practice_config(make_config: Callable[..., Config], folder: Path) -> Config:
    config = make_config(broker={"type": "practice"}, brain=QUIET)
    return config.model_copy(update={"data_dir": folder})


def test_the_account_survives_a_restart(make_config: Callable[..., Config], tmp_path: Path) -> None:
    config = practice_config(make_config, tmp_path)
    clock = [NOON + 5]
    broker = PracticeBroker(config, clock=lambda: clock[0])
    tick = broker.tick("EURUSD")
    assert tick is not None
    order = Order("fxw-1", "EURUSD", 1, 0.01, tick.bid - 0.01, tick.bid + 0.0005)
    ticket = broker.send(order).ticket

    clock[0] += 48 * HOUR  # switched off for two days, while the target was reached
    again = PracticeBroker(config, clock=lambda: clock[0])
    assert again.find_ticket("fxw-1", 0) == ticket
    again.now()
    closed = again.closed_trade(ticket)
    assert closed is not None
    assert closed.pnl > 0
    assert again.account().balance == pytest.approx(1000 + closed.pnl)


def test_prices_stand_still_on_the_weekend(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    saturday = NOON + 4 * 24 * HOUR
    broker = PracticeBroker(practice_config(make_config, tmp_path), clock=lambda: saturday)
    assert broker.tick("EURUSD") is None
    assert len(broker.bars("EURUSD", "H1", 100)) == 100


def test_only_a_fresh_account_can_be_filled(
    make_config: Callable[..., Config], tmp_path: Path
) -> None:
    config, store = practice_config(make_config, tmp_path), Store(tmp_path / "x.db")
    fill(config, store, days=30, say=lambda _: None)
    assert len(store.equity(0)) > 100
    assert store.models()
    store.set("process", {"started": 1})
    with pytest.raises(FatalError, match="already been used"):
        fill(config, store, days=30)
    with pytest.raises(FatalError, match="practice"):
        fill(make_config(), store, days=30)
