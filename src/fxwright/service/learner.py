"""Learning in the background, in a process of its own."""

from __future__ import annotations

import hashlib
import importlib
import json
import logging
import multiprocessing as mp
import time
from collections.abc import Callable
from multiprocessing.connection import Connection
from typing import Any

from fxwright import __version__
from fxwright.brain import attempts
from fxwright.brain.core import StrategyModel
from fxwright.brain.hypothesis import NOTEBOOK, Notebook
from fxwright.brain.learning import learn_all
from fxwright.brokers.base import Broker
from fxwright.brokers.sim import Market
from fxwright.config import Config
from fxwright.data.context import ContextTable
from fxwright.data.history import History
from fxwright.execution import Notify
from fxwright.service.models import choose, load_models, price_source, save_models
from fxwright.service.pool import Pool, fetch_pool
from fxwright.store import Store

log = logging.getLogger(__name__)


def _learn_worker(
    conn: Connection,
    config: Config,
    data: dict[str, Market],
    context: ContextTable,
    now: float,
    trials: int,
    pool: Pool,
) -> None:
    try:
        for module in config.plugins:
            importlib.import_module(module)
        conn.send(learn_all(config, data, context, now, trials, pool))
    except Exception as exc:
        conn.send(f"{type(exc).__name__}: {exc}")


def count_attempts(config: Config, store: Store, now: float) -> int:
    """Writes down what is about to be tried, and tells how many attempts that makes."""
    tried = attempts.add(config, store.get(attempts.KEY) or {}, now)
    store.set(attempts.KEY, tried)
    researched = len(Notebook(config.data_dir / NOTEBOOK).rows())
    return attempts.count(config, tried, now, researched)


class Learner:
    """Re-qualifies every strategy in a separate process while trading continues."""

    def __init__(self, config: Config, store: Store, history: History, notify: Notify) -> None:
        self._config, self._store, self._history, self._notify = config, store, history, notify
        self._process: mp.process.BaseProcess | None = None
        self._conn: Any = None  # the Connection type differs per platform
        self._retry_at = 0.0

    @property
    def fingerprint(self) -> str:
        """Changes whenever the configuration would change what was learned."""
        c = self._config
        relevant = {
            "version": __version__,
            "context": c.brain.use_global_context,
            "markets": [m.model_dump() for m in c.markets],
            "costs": c.costs.model_dump(),
            "learning": c.brain.learning.model_dump(),
            "spread": c.brain.max_spread_to_stop,
            "weekend": c.risk.close_before_weekend,
            "source": price_source(c),
        }
        return hashlib.sha256(json.dumps(relevant, sort_keys=True).encode()).hexdigest()[:16]

    def due(self, now: float) -> bool:
        if self._process is not None:
            return False
        if self._store.get("learn_request"):  # the owner asked for it
            self._store.delete("learn_request")
            return True
        if now < self._retry_at:
            return False
        last: dict[str, Any] | None = self._store.get("learned")
        if last is None or last["fingerprint"] != self.fingerprint:
            return True
        return bool(now - last["time"] >= self._config.brain.learning.relearn_hours * 3600)

    @property
    def is_busy(self) -> bool:
        return self._process is not None

    def start(
        self,
        broker: Broker,
        context: ContextTable,
        now: float,
        fetched: Callable[[str, int | None], None],
        alive: Callable[[], None] = lambda: None,
    ) -> None:
        """`fetched` hears of each market twice: before its prices arrive, and how many did.
        `alive` is called while the prices of the markets that nobody trades arrive."""
        data = {}
        for m in self._config.markets:
            years = self._config.brain.learning.history_years
            fetched(m.symbol, None)
            data[m.symbol] = self._history.update(broker, m.symbol, m.timeframe, years)
            fetched(m.symbol, len(data[m.symbol].bars))
        pool = fetch_pool(self._config, broker, self._history, alive)
        trials = count_attempts(self._config, self._store, now)
        spawn = mp.get_context("spawn")
        self._conn, child = spawn.Pipe(duplex=False)
        self._process = spawn.Process(
            target=_learn_worker,
            args=(child, self._config, data, context, now, trials, pool),
            daemon=True,
        )
        self._process.start()
        child.close()
        self._store.set("learning", time.time())
        log.info("Learning started; trading continues meanwhile")

    def postpone(self, now: float, reason: str) -> None:
        self._retry_at = now + 3600
        self._notify(f"Learning failed, retrying in an hour: {reason}")

    def poll(self, now: float) -> list[StrategyModel] | None:
        """New models once learning finishes, otherwise None."""
        if self._process is None or self._conn is None:
            return None
        if not self._conn.poll():
            if self._process.is_alive():
                return None
            result: Any = "the learning process died"
        else:
            try:
                result = self._conn.recv()
            except EOFError:
                result = "the learning process died"
        self._process.join(timeout=5)
        self._process = self._conn = None
        self._store.delete("learning")
        if isinstance(result, str):
            self.postpone(now, result)
            return None
        last = self._store.get("learned")
        if last and last["fingerprint"] == self.fingerprint:
            result = choose(load_models(self._store), result)
        save_models(self._store, result, self.fingerprint, now)
        passed = [f"{m.strategy} on {m.symbol}" for m in result if m.qualified]
        self._notify(
            f"Learning finished: {len(passed)} of {len(result)} strategies qualified"
            + (f" ({', '.join(passed)})" if passed else "")
        )
        return list(result)
