"""Fill a practice account with a simulated past, so there is something to look at on day one."""

from __future__ import annotations

import time
from collections.abc import Callable

from fxwright.brain import attempts
from fxwright.brain.core import Brain
from fxwright.brain.learning import learn_all
from fxwright.brokers.practice import PracticeBroker
from fxwright.brokers.sim import Market
from fxwright.config import Config
from fxwright.data.context import empty_table
from fxwright.domain import FatalError
from fxwright.engine import Engine
from fxwright.service import save_models
from fxwright.store import Store


def fill(config: Config, store: Store, days: int, say: Callable[[str], None] = print) -> None:
    """Learn on the bars before `days` ago, then trade every bar since with the real engine."""
    if config.broker.type != "practice":
        raise FatalError("Only a configuration with broker type `practice` can be filled.")
    if store.get("process") or store.closed_since(0):
        raise FatalError("This practice account has already been used.")
    end = time.time()
    clock = [end - days * 86_400]
    broker = PracticeBroker(config, clock=lambda: clock[0])
    say("Learning from generated prices")
    data = {
        m.symbol: Market(broker.bars(m.symbol, m.timeframe, 12_000), broker.spec(m.symbol))
        for m in config.markets
    }
    models = learn_all(config, data, empty_table(), clock[0])
    save_models(store, models, "practice", clock[0])  # the bot will learn again when it starts
    store.set(attempts.KEY, attempts.add(config, {}, clock[0]))

    say(f"Trading {days} simulated days")
    brain = Brain(config, needs_proof=False)
    brain.load(models)
    engine = Engine(config, broker, store, brain, notify=lambda _: None)
    for moment in [t for t in broker.timeline() if clock[0] < t <= end]:
        clock[0] = moment
        broker.now()
        account = engine.step()
        store.log_equity(moment, account.equity, account.balance)
    say("Practice account ready")
