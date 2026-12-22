"""Trades the AI wants during a conversation or on its mission.

They take the very path of the trades it decides on at every bar: the same limits, the same size
rules, the same journal. So nothing can add up to more than the settings allow.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import partial
from typing import TYPE_CHECKING, Any

from fxwright.brain.picture import describe
from fxwright.brokers.base import Broker
from fxwright.domain import FatalError, Signal, SymbolSpec, Tick
from fxwright.execution import Executor, blocks
from fxwright.intent import LEAST_SHARE, STRATEGY, Intent, to_signal
from fxwright.jev import connect
from fxwright.risk import RiskGuard, Size, size_position
from fxwright.store import Store
from fxwright.web.inputs import number, problem

if TYPE_CHECKING:
    from fxwright.config import Config
    from fxwright.web.app import App


@dataclass(frozen=True, slots=True)
class _Plan:
    signal: Signal
    size: Size
    tick: Tick
    spec: SymbolSpec
    against: list[str]


def _plan(config: Config, broker: Broker, store: Store, given: dict[str, Any]) -> _Plan:
    symbol, side = str(given.get("symbol", "")), given.get("side")
    if side not in (1, -1):
        raise problem("side", "1 buys, -1 sells")
    tick = broker.tick(symbol)
    if tick is None:
        raise FatalError("The market is closed.")
    account, spec = broker.account(), broker.spec(symbol)
    if account.is_demo != (config.mode == "demo"):
        raise FatalError("The open account is not of the kind chosen in the settings.")
    share = min(max(number(given, "share", 1), LEAST_SHARE), 1.0)
    want = Intent(symbol, side, number(given, "sl"), number(given, "tp", 0), share)
    signal = to_signal(want, tick, spec, config.brain.max_spread_to_stop)
    if isinstance(signal, str):
        raise FatalError(signal)
    commission = config.costs.commission_per_lot
    size = size_position(spec, account.equity, signal.stop_distance, share, config.risk, commission)
    against = blocks(RiskGuard(config.risk, store), broker, store, symbol)
    if not size.volume:
        against.append(size.reason)
    return _Plan(signal, size, tick, spec, against)


def review(app: App, given: dict[str, Any]) -> dict[str, Any]:
    """What the order would be, and `refused` when a limit of the settings is reached."""
    if not app.is_running():
        raise FatalError("The bot is switched off. Start it first: it watches the loss limits.")

    def look(config: Config, store: Store) -> dict[str, Any]:
        plan = app.feed.broker(lambda broker: _plan(config, broker, store, given))
        account = app.trading.account()["account"]
        spec, size, signal = plan.spec, plan.size, plan.signal
        reward = spec.money(signal.target_distance, size.volume) if signal.target_distance else None
        return {
            "volume": size.volume,
            "entry": plan.tick.ask if signal.side > 0 else plan.tick.bid,
            "risk_money": size.risk_money,
            "risk_pct": size.risk_money / account["equity"] * 100,
            "reward_money": reward,
            "cap_pct": config.risk.max_risk_per_trade_pct,
            "above_cap": False,
            "is_demo": account["is_demo"],
            "currency": account["currency"],
            "refused": "; ".join(plan.against),
        }

    found: dict[str, Any] = app.with_store(look)
    return {**found, "reason_fits": None if found["refused"] else _reason_fits(app, given)}


def place(app: App, given: dict[str, Any]) -> dict[str, Any]:
    def act(config: Config, store: Store, broker: Broker) -> str:
        plan = _plan(config, broker, store, given)
        symbol, now = plan.signal.symbol, broker.now()
        if plan.against:
            raise FatalError("; ".join(plan.against))
        guard = RiskGuard(config.risk, store)
        result = Executor(broker, store, app.inform).open(
            plan.signal,
            plan.size,
            plan.tick,
            plan.spec,
            int(now),
            None,  # no fixed end: the stop, the target or the AI closes it
            lambda: blocks(guard, broker, store, symbol),
        )
        # The lesson after the trade starts from this reason.
        store.log_decision(now, symbol, result, [f"{STRATEGY}: {given.get('reason', '')}"[:1000]])
        return result

    result = app.with_store(lambda config, store: app.feed.broker(partial(act, config, store)))
    if result != "opened":
        raise FatalError(f"The order was not carried out: {result}.")
    return {"result": result, "note": "Listed in get_account. The stop and target are active."}


def check_stop(app: App, given: dict[str, Any]) -> None:
    """A stop may follow the price, but never give a losing trade more room."""
    position = _find(app, given)
    stop, old, side = number(given, "sl"), position["sl"], position["side"]
    if old and side * (stop - old) < 0:
        raise problem("sl", "a stop may only move closer to the price, never further away")


def _find(app: App, given: dict[str, Any]) -> dict[str, Any]:
    view, ticket = app.trading.account(), int(number(given, "ticket"))
    for one in (*view["positions"], *view["pending"]):
        if one["ticket"] == ticket:
            return dict(one)
    raise FatalError("This position is already closed.")


def is_own(app: App, given: dict[str, Any]) -> bool:
    """Whether FXWright opened it. What the owner opened by hand is not touched without asking."""
    return bool(_find(app, given)["owner"] == "bot")


def _reason_fits(app: App, order: dict[str, Any]) -> float | None:
    """How likely the stated reason agrees with the chart. Models do make up numbers."""
    config = app.config().brain.jev
    jev = connect(config.route, config.timeout_seconds, app.secret) if config.enabled else None
    if jev is None:
        return None
    state = {
        "order": {key: order.get(key) for key in ("symbol", "sl", "tp")},
        "direction": "buy" if order.get("side") == 1 else "sell",
        "reason": str(order.get("reason", ""))[:1000],
        "charts": {
            frame: describe(app.feed.bars(str(order["symbol"]), frame, 300))
            for frame in ("M15", "H1", "H4")
        },
    }
    answer = jev.ask(
        state, {"fits": "The facts named in `reason` agree with the figures in `charts`"}
    )
    return answer["fits"] if answer else None
