"""Commands that look at history: learn, backtest and import."""

from __future__ import annotations

import argparse
import json
import time
from dataclasses import asdict
from pathlib import Path

from fxwright.backtest import run_backtest
from fxwright.brain.again import compare
from fxwright.brain.chance import CAUTION
from fxwright.brain.learning import learn_all
from fxwright.brain.mind import key_of
from fxwright.charts import learning_chart
from fxwright.cli.common import Add, load_data, open_history, open_store, print_models
from fxwright.config import load_config
from fxwright.domain import TIMEFRAMES
from fxwright.service import (
    Learner,
    SingleInstance,
    load_models,
    save_models,
)

_FEW = 30


def learn(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    lock = SingleInstance(config.data_dir / "fxwright.lock")  # a running bot learns by itself
    try:
        store, now = open_store(config), time.time()
        data, context, pool = load_data(config, args.synthetic, to_learn=True)
        models = learn_all(config, data, context, now, store.get("first_learned"), pool)
        print_models(models)
        folder = config.data_dir / "charts" / ("synthetic" if args.synthetic else "")
        for symbol in data:
            mine = [m for m in models if m.symbol == symbol]
            title = f"{symbol} (synthetic)" if args.synthetic else symbol
            print(f"Chart: {learning_chart(folder / f'learning_{symbol}.png', title, mine)}")
        if args.synthetic:
            print("\nSynthetic data: the models were not saved.")
        else:
            learner = Learner(config, store, open_history(config), print)
            save_models(store, models, learner.fingerprint, now)
    finally:
        lock.release()
    return 0


def backtest(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    models = [] if args.synthetic else load_models(open_store(config))
    data, context, _ = load_data(config, args.synthetic)
    report = run_backtest(config, data, args.balance, models, context)
    if args.json:
        print(json.dumps(asdict(report)))
        return 0
    print(report)
    if models:
        print("\nThe models were fitted on this history. Trust `fxwright learn`, not this number.")
    return 0


def decisions(args: argparse.Namespace) -> int:
    """What became of the views of the AI and the strategies, and other rules for the AI."""
    config = load_config(args.config)
    store = open_store(config)
    print("Written down as they happened, after the spread and before slippage:")
    for agent in store.voters():
        r = [v["r"] for v in store.views(agent) if v["r"] is not None and v["action"] != "wait"]
        if r:
            print(f"  {agent:<34} {_summary(r)}")
    lead = next((m for m in config.team.members if m.role == "decide" and m.enabled), None)
    claims = store.claims(key_of(lead)) if lead else []
    print(f"\nThe AI's decisions again, under other rules. {len(claims)} of them named a chance.")
    if len(claims) < _FEW:
        print(f"  Too early: this starts to tell something from about {_FEW} on.")
        return 0
    print(f"  {'pause':<7}{'gate':<7}{'earlier':<34}the latest 30%, held back")
    for outcome in compare(claims, CAUTION[config.mode]):
        gate = "yes" if outcome.rules.has_gate else "no"
        print(
            f"  {outcome.rules.pause_hours:g} h    {gate:<7}{_summary(outcome.earlier):<34}"
            f"{_summary(outcome.later)}"
        )
    return 0


def _summary(r: list[float]) -> str:
    return f"{len(r)} trades, {sum(r) / len(r):+.3f}R each" if r else "no trades"


def import_bars(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    count = open_history(config).import_csv(args.symbol, args.timeframe, args.file)
    print(f"Imported {count} bars of {args.symbol} {args.timeframe}.")
    return 0


def register(add: Add) -> None:
    text = "use generated data, no broker needed"
    command = add("learn", learn, "qualify strategies now and print the evidence")
    command.add_argument("--synthetic", action="store_true", help=text)
    command = add("backtest", backtest, "replay history through the full engine")
    command.add_argument("--synthetic", action="store_true", help=text)
    command.add_argument("--json", action="store_true")
    command.add_argument("--balance", type=float, default=1000.0)
    add("decisions", decisions, "what became of every view, and the AI's under other rules")
    command = add("import", import_bars, "add third-party bars (CSV, UTC) to the training archive")
    command.add_argument("symbol")
    command.add_argument("timeframe", choices=sorted(TIMEFRAMES))
    command.add_argument("file", type=Path)
