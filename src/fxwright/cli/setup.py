"""Commands for the first time: init, doctor, probe, trial, add, ai and practice."""

from __future__ import annotations

import argparse
import getpass
import json
import os
from collections.abc import Callable
from pathlib import Path
from typing import Any

import yaml

from fxwright import ai, checks, claude, packages, trial
from fxwright.ai import codex_model, openrouter
from fxwright.ai.elsewhere import Elsewhere, is_needed
from fxwright.brain.strategies import STRATEGIES
from fxwright.brokers import create_broker
from fxwright.cli.common import Add, open_store
from fxwright.config import RISK_PROFILES, Config, add_secrets, load_config
from fxwright.domain import FatalError
from fxwright.practice import fill
from fxwright.service import SingleInstance


def _ask(question: str, default: str, check: Callable[[str], bool] = lambda _: True) -> str:
    while True:
        answer = input(f"{question} [{default}]: ").strip() or default
        if check(answer):
            return answer
        print("  Not a valid choice.")


def init(args: argparse.Namespace) -> int:
    path: Path = args.config
    env = path.parent / ".env"
    if path.exists() or env.exists():
        raise FatalError(f"{path} or {env} already exists. Edit it, or remove it to start over.")
    print("FXWright setup. Press Enter to accept a default.\n")
    symbols = _ask("Symbols, exactly as your broker names them", "EURUSD,GBPUSD").split(",")
    timeframe = _ask("Timeframe (M15, M30, H1, H4)", "H1", {"M15", "M30", "H1", "H4"}.__contains__)
    profile = _ask(
        f"Risk profile ({', '.join(RISK_PROFILES)})", "conservative", RISK_PROFILES.__contains__
    )
    zone = _ask("Your time zone (starts the trading day)", "UTC")
    server = _ask("MT5 demo server name (blank: use the account open in the terminal)", "")
    broker: dict[str, Any] = {"type": "mt5"}
    secrets: list[str] = []
    if server:
        broker["server"] = server
        secrets.append("FXWRIGHT_MT5_LOGIN=" + _ask("MT5 login number", "", str.isdigit))
        secrets.append("FXWRIGHT_MT5_PASSWORD=" + getpass.getpass("MT5 password (hidden): "))
    token = getpass.getpass("Telegram bot token (hidden, blank to skip): ").strip()
    if token:
        secrets.append(f"FXWRIGHT_TELEGRAM_TOKEN={token}")
        secrets.append("FXWRIGHT_TELEGRAM_CHAT_ID=" + _ask("Telegram chat ID", ""))
    raw = {
        "mode": "demo",
        "broker": broker,
        "markets": [
            {"symbol": s.strip(), "timeframe": timeframe, "strategies": sorted(STRATEGIES)}
            for s in symbols
            if s.strip()
        ],
        "risk": {**RISK_PROFILES[profile], "day_timezone": zone},
    }
    Config.model_validate(raw)
    path.write_text(yaml.safe_dump(raw, sort_keys=False), encoding="utf-8")
    env.touch(mode=0o600)
    env.write_text("\n".join(secrets) + "\n", encoding="utf-8")
    print(f"\nWrote {path} and {env}. Next: `fxwright doctor`, then `fxwright run`.")
    return 0


def doctor(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    broker = create_broker(config)
    broker.connect()
    try:
        results = checks.run_checks(config, broker)
    finally:
        broker.close()
    problems = sum(check.ok is False for check in results)
    if args.json:
        print(json.dumps([check._asdict() for check in results]))
        return 0
    for check in results:
        print(f"[{ {True: 'ok', False: 'FAIL', None: 'skip'}[check.ok] }] {check.text}")
    print("\nReady." if not problems else f"\n{problems} problem(s) to fix before `fxwright run`.")
    return 1 if problems else 0


def probe(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    broker = create_broker(config)
    broker.connect()
    try:
        print(json.dumps(checks.probe(config, broker)))
    finally:
        broker.close()
    return 0


def trial_order(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    lock = SingleInstance(config.data_dir / "fxwright.lock")  # a running bot would adopt the trade
    broker = create_broker(config)
    try:
        broker.connect()
        print(json.dumps([check._asdict() for check in trial.run(config, broker)]))
    finally:
        broker.close()
        lock.release()
    return 0


def add_package(args: argparse.Namespace) -> int:
    packages.install(args.package)
    print("Installed.")
    return 0


def use_ai(args: argparse.Namespace) -> int:
    if args.action == "check":
        print(ai.route(load_config(args.config), os.environ.get, "agent", 20).check())
        return 0
    data = args.config.parent / "data"
    elsewhere = Elsewhere(data)
    try:
        if args.provider == "openrouter":
            name = ai.Keys.name("openrouter", args.account)
            key = (
                openrouter.sign_in_elsewhere(args.origin, elsewhere)
                if is_needed()
                else openrouter.sign_in()
            )
            add_secrets(args.config.parent / ".env", {name: key})
        elif args.provider == "codex":
            home = ai.Keys(os.environ.get, data).codex_home(args.account)
            codex_model.sign_in(home, elsewhere)
        else:
            claude.sign_in(data / "tools", elsewhere)
    finally:
        elsewhere.done()
    print("Signed in.")
    return 0


def practice(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    lock = SingleInstance(config.data_dir / "fxwright.lock")
    try:
        fill(config, open_store(config), args.days)
    finally:
        lock.release()
    return 0


def register(add: Add) -> None:
    add("init", init, "answer a few questions and write config.yaml and .env")
    text = "check the broker, the server clock and whether the account can trade"
    add("doctor", doctor, text).add_argument("--json", action="store_true")
    add("probe", probe, "print the account and its symbols as JSON")
    add("trial", trial_order, "open and close one smallest trade in a demo account")
    text = "install an optional package: mt5 or claude"
    add("add", add_package, text).add_argument("package", choices=packages.PACKAGES)
    text = "sign in to an AI provider in the browser, or check the model of the agent"
    parser = add("ai", use_ai, text)
    parser.add_argument("action", choices=("login", "check"))
    signs_in = ("claude", "codex", "openrouter")
    parser.add_argument("provider", nargs="?", choices=signs_in, default="claude")
    parser.add_argument("--account", type=int, default=1, help="1 to 9, for several accounts")
    text = "address of the interface in your browser"
    parser.add_argument("--origin", default="http://localhost:8787", help=text)
    text = "fill a new practice account with simulated trading"
    add("practice", practice, text).add_argument("--days", type=int, default=90)
