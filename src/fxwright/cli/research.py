"""Commands that look at history: learn, backtest and import."""

from __future__ import annotations

import argparse
import json
import os
import time
from dataclasses import asdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from fxwright.ai import route
from fxwright.backtest import run_backtest
from fxwright.brain import hypothesis
from fxwright.brain.again import compare
from fxwright.brain.chance import CAUTION
from fxwright.brain.final import final_look
from fxwright.brain.ideas import suggest
from fxwright.brain.learning import learn_all
from fxwright.brain.mind import key_of
from fxwright.brokers import create_broker
from fxwright.brokers.base import Broker, names_at
from fxwright.charts import learning_chart
from fxwright.cli.common import (
    Add,
    beside_a_coin,
    load_data,
    open_history,
    open_store,
    print_models,
)
from fxwright.config import Config, load_config
from fxwright.data.history import History
from fxwright.domain import TIMEFRAMES, FatalError
from fxwright.memory import Memory
from fxwright.service import (
    Learner,
    SingleInstance,
    count_attempts,
    load_models,
    save_models,
)
from fxwright.team import KEPT, LEAN, early_closes, leans
from fxwright.web.process import is_locked

_FEW = 30
_ENOUGH_BARS = 2_000


def learn(args: argparse.Namespace) -> int:
    config = load_config(args.config)
    lock = SingleInstance(config.data_dir / "fxwright.lock")  # a running bot learns by itself
    try:
        store, now = open_store(config), time.time()
        data, context, pool = load_data(config, args.synthetic, to_learn=True)
        trials = None if args.synthetic else count_attempts(config, store, now)
        models = learn_all(config, data, context, now, trials, pool)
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
        if agent.startswith(LEAN):
            known = leans(store, agent.removeprefix(LEAN))
            text = f"right {known['right']} of {known['judged']} times, guessing: half"
            print(f"  {agent:<34} {text} ({known['against_guessing']})")
        elif r and agent != KEPT:
            print(f"  {agent:<34} {_summary(r)}")
    closed = early_closes(store)
    if closed.all:
        print("\nPositions that the AI closed early, had they been kept from then on:")
        print(f"  {'all':<34} {_summary(closed.all)}")
        print(f"  {'within two bars and the noise':<34} {_summary(closed.noise)}")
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


def research(args: argparse.Namespace) -> int:
    """Test an idea that was written down before, once."""
    config = load_config(args.config)
    broker, history = create_broker(config), open_history(config)
    now = time.time()
    notebook = hypothesis.Notebook(config.data_dir / hypothesis.NOTEBOOK)
    today = datetime.fromtimestamp(now, UTC).date()
    broker.connect()
    try:
        file = args.file
        if file is None:
            if args.final:
                raise FatalError("Name the file of the idea.")
            wait = config.brain.llm.timeout_seconds
            model = route(config, os.environ.get, "trade", wait)
            offered = _offered(config, broker, history)
            language = Memory(config.data_dir).language()
            file = suggest(model, config.data_dir / "ideas", offered, notebook, today, language)
            if not args.json:
                print(f"The AI wrote down {file}:\n\n{file.read_text(encoding='utf-8')}")
        idea = hypothesis.load(file)
        years = hypothesis.years_since(hypothesis.start(idea), now)
        data = {s: history.update(broker, s, idea.timeframe, years) for s in idea.symbols}
    finally:
        broker.close()
    if args.final:
        row = final_look(idea, data, config, notebook, today, now)
    else:
        row = hypothesis.examine(idea, data, config, notebook, now)
    print(json.dumps(row) if args.json else _final(row) if args.final else _verdict(row))
    return 0


def _offered(config: Config, broker: Broker, history: History) -> dict[str, list[str]]:
    """What the AI may choose from, by bar length.

    Years of new prices keep the terminal busy, and the bot shares it. So while the bot runs, only
    markets count that are in the archive already.
    """
    if config.broker.type == "practice":
        first = config.markets[0].timeframe  # the same for all of them there
        return {first: [market.symbol for market in config.markets]}
    known = history.known(_ENOUGH_BARS)
    if known and is_locked(config):
        return known
    names = names_at(broker.symbols(), config.brain.learning.learn_from, set())
    return {timeframe: names for timeframe in ("H1", "H4", "D1")}


def _final(row: dict[str, Any]) -> str:
    s, (first, last) = row["stats"], row["days"]
    word = "It holds" if row["passed"] else "It does not hold"
    lines = [
        f"{word}: {row['name']} on the days after its test, {first} to {last}",
        f"      {s['trades']:.0f} trades, {s['mean_r'] + s['mean_cost_r']:+.3f}R before costs, "
        f"{s['mean_r']:+.3f}R after, confidence {s['confidence']:.0%}",
        *(f"      {reason}" for reason in row["reasons"]),
    ]
    if row["is_known"]:
        lines.append("      This is the kept result. Those days can prove something only once.")
    return "\n".join(lines)


def _verdict(row: dict[str, Any]) -> str:
    s = row["stats"]
    lines = [
        f"{'PASS' if row['passed'] else 'fail'}  {row['name']} (attempt {row['attempt']}, "
        f"prices {row['data']}, rule {row['rule']})",
        f"      {s['trades']:.0f} trades, {s['mean_r'] + s['mean_cost_r']:+.3f}R before costs, "
        f"{s['mean_r']:+.3f}R after, confidence {s['confidence']:.0%}",
        *(f"      {reason}" for reason in row["reasons"]),
    ]
    if "random_mean_r" in s:
        lines.insert(2, f"      {beside_a_coin(s)}")
    if row["is_known"]:
        lines.append("      This rule was tested on these prices before. It does not count again.")
    if row["passed"]:
        lines.append(
            "      Next: once enough days have passed since, look at them with --final, which"
        )
        lines.append(
            "      --final, which works only once. Then add the strategy to a market. It is"
        )
        lines.append(
            "      written down, not traded, until learning on that market finds the same."
        )
    return "\n".join(lines)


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
    command = add("research", research, "test an idea written down in a file, once")
    text = "the idea; without it, the AI writes one down, and that one is tested"
    command.add_argument("file", type=Path, nargs="?", help=text)
    text = "one last look at an idea that passed, on the days after its test"
    command.add_argument("--final", action="store_true", help=text)
    command.add_argument("--json", action="store_true")
    command = add("import", import_bars, "add third-party bars (CSV, UTC) to the training archive")
    command.add_argument("symbol")
    command.add_argument("timeframe", choices=sorted(TIMEFRAMES))
    command.add_argument("file", type=Path)
