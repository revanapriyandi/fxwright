"""Setup checks: can this account, clock and capital actually trade the configured markets?"""

from __future__ import annotations

import os
from typing import Any, NamedTuple

from fxwright import jev
from fxwright.ai import route
from fxwright.autoconfig import clock_gap, propose
from fxwright.brain.market_state import atr
from fxwright.brokers.base import Broker
from fxwright.config import Config
from fxwright.domain import FatalError
from fxwright.risk import size_position

ALGO_OFF = "algorithmic trading is switched off in MetaTrader 5"


class Check(NamedTuple):
    ok: bool | None  # None: could not be checked now
    text: str


def _second_opinion(config: Config) -> Check:
    try:
        return Check(True, route(config, os.environ.get, "trade", 20).check())
    except FatalError as exc:
        return Check(False, str(exc))


def run_checks(config: Config, broker: Broker) -> list[Check]:
    """Expects a connected broker."""
    account = broker.account()
    kind = "demo" if account.is_demo else "REAL"
    out = [
        Check(
            account.is_demo == (config.mode == "demo"),
            f"account is {kind}, mode is {config.mode}, "
            f"equity {account.equity:.2f} {account.currency}",
        )
    ]
    if not account.can_trade:
        out.append(Check(False, ALGO_OFF))
    if config.brain.jev.enabled:
        out.append(Check(*jev.check(config.brain.jev.route, os.environ.get)))
    if config.brain.llm.enabled or config.is_led_by_ai:
        out.append(_second_opinion(config))
    for market in config.markets:
        name = market.symbol
        try:
            spec = broker.spec(name)
        except FatalError as exc:
            out.append(Check(False, str(exc)))
            continue
        gap = clock_gap(broker, name)
        if gap is None:
            out.append(Check(None, f"{name}: market closed, server clock not checked"))
        else:
            advice = "" if abs(gap) < 0.05 else "; fix broker.server_offset_hours"
            text = f"{name}: last quote is {gap:+.2f} h from the local clock{advice}"
            out.append(Check(abs(gap) < 0.05, text))
        bars = broker.bars(name, market.timeframe, 200)
        size = size_position(spec, account.equity, 2 * atr(bars, 14), 1.0, config.risk)
        if size.volume:
            risk = size.risk_money / account.equity
            out.append(Check(True, f"{name}: typical trade {size.volume:g} lot, risk {risk:.2%}"))
        else:
            out.append(Check(False, f"{name}: typical trade impossible, {size.reason}"))
    return out


def probe(config: Config, broker: Broker) -> dict[str, Any]:
    """What the setup screen needs to know about a freshly connected account."""
    account = broker.account()
    return {
        "equity": account.equity,
        "currency": account.currency,
        "is_demo": account.is_demo,
        "can_trade": account.can_trade,
        "server": account.server,
        "login": account.login,
        "symbols": broker.symbols(),
        **propose(config, broker),
    }
