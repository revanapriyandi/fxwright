"""Commands that run the bot: run, web, stop, halt, resume and status."""

from __future__ import annotations

import argparse
import contextlib
import json
import logging
import os
import signal
import sqlite3
import threading
import time
from datetime import UTC, datetime
from logging.handlers import RotatingFileHandler

from fxwright.brokers import create_broker
from fxwright.cli.common import Add, global_context, open_history, open_store, print_models
from fxwright.config import Config, load_config
from fxwright.domain import FatalError
from fxwright.notify import Notifier
from fxwright.risk import RiskGuard
from fxwright.service import (
    Service,
    SingleInstance,
    load_models,
)


def setup_logging(config: Config) -> None:
    folder = config.data_dir / "logs"
    folder.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
        handlers=[
            logging.StreamHandler(),
            RotatingFileHandler(
                folder / "fxwright.log", maxBytes=5_000_000, backupCount=5, encoding="utf-8"
            ),
        ],
    )


def _watch_for_stop(config: Config, since: float, stop: threading.Event) -> None:
    """`fxwright stop` and the web interface ask through the database, so any process can."""
    store = open_store(config)
    while not stop.wait(1):
        with contextlib.suppress(sqlite3.Error):
            if (store.get("stop") or 0) > since:
                stop.set()


def run(args: argparse.Namespace) -> int:
    since = float(os.environ.get("FXWRIGHT_REQUESTED_AT") or time.time())
    config = load_config(args.config)
    lock = SingleInstance(config.data_dir / "fxwright.lock")
    setup_logging(config)
    store, started = open_store(config), time.time()
    error, clean = None, False
    store.set("process", {"started": started, "ended": None, "error": None})
    notify = Notifier()
    try:
        service = Service(
            config,
            create_broker(config),
            store,
            open_history(config),
            global_context(config),
            notify,
        )
        for name in (signal.SIGINT, signal.SIGTERM):
            signal.signal(name, lambda *_: service.stop.set())
        threading.Thread(
            target=_watch_for_stop, args=(config, since, service.stop), daemon=True
        ).start()
        service.run()
        clean = True
    except FatalError as exc:
        error = str(exc)
        notify(f"FXWright cannot continue: {exc}")
        raise
    finally:
        # A crash leaves "ended" empty, which tells the web interface to start the bot again.
        if clean or error:
            store.set("process", {"started": started, "ended": time.time(), "error": error})
        lock.release()
    return 0


def web(args: argparse.Namespace) -> int:
    from fxwright.web.server import serve

    return serve(args.config.resolve(), args.host, args.port, not args.no_browser)


def stop(args: argparse.Namespace) -> int:
    store = open_store(load_config(args.config))
    store.set("wanted", False)
    store.set("stop", time.time())
    print("Asked the bot to stop. Open positions keep their stop loss at the broker.")
    return 0


def halt(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    RiskGuard(config.risk, open_store(config)).halt("stopped by the owner")
    print("Halted. A running bot closes its positions within seconds and opens nothing new.")
    return 0


def resume(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    RiskGuard(config.risk, open_store(config)).resume()
    print("Resumed. The drawdown limit now counts from current equity.")
    return 0


def status(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    store = open_store(config)
    beat = store.get("heartbeat")
    if beat is None:
        print("Never ran yet.")
    else:
        age = time.time() - beat["time"]
        state = "running" if age < 120 else f"NOT RUNNING for {age / 60:.0f} min"
        print(f"{state}, {beat['mode']} mode, equity {beat['equity']:.2f} {beat['currency']}")
    halted = RiskGuard(config.risk, store).halted
    if halted:
        print(f"HALTED: {halted}")
    print("\nOpen positions")
    for row in store.orders("open", "unknown"):
        side = "BUY" if row["side"] > 0 else "SELL"
        print(f"  {side} {row['symbol']} {row['volume']:g} lot, {row['strategy']}, {row['status']}")
    week = store.closed_since(time.time() - 7 * 86_400)
    print(f"\nLast 7 days: {len(week)} trades, {sum(r['pnl'] for r in week):+.2f}")
    print("\nStrategies")
    print_models(load_models(store))
    print(f"\nPictures: {config.data_dir / 'charts'}")
    print("\nLatest decisions (UTC)")
    for row in store.decisions(args.decisions):
        when = datetime.fromtimestamp(row["time"], UTC).strftime("%m-%d %H:%M")
        print(f"  {when} {row['symbol']} {row['outcome']}: {'; '.join(json.loads(row['reasons']))}")
    return 0


def register(add: Add) -> None:
    command = add("web", web, "open the web interface: set up, watch and control the bot")
    command.add_argument("--host", default="127.0.0.1", help="other addresses need a password")
    command.add_argument("--port", type=int, default=8787)
    command.add_argument("--no-browser", action="store_true")
    add("run", run, "trade and learn until stopped")
    add("stop", stop, "end a running bot, leaving positions to their stop loss and target")
    add("halt", halt, "kill switch: close positions and stop trading")
    add("resume", resume, "lift a halt")
    text = "show health, positions, strategies and recent decisions"
    add("status", status, text).add_argument("--decisions", type=int, default=10)
