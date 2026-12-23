"""Setup checks: can this account, clock and capital actually trade the configured markets?"""

from __future__ import annotations

import os
import time
from typing import Any, NamedTuple

from pydantic import BaseModel

from fxwright import jev
from fxwright.ai import PROVIDERS, Keys
from fxwright.autoconfig import clock_gap, propose
from fxwright.brain.market_state import atr
from fxwright.brokers.base import Broker
from fxwright.config import Config
from fxwright.data.news import CALENDAR_FILE, Calendar, Headlines
from fxwright.domain import Account, FatalError
from fxwright.risk import exposure, size_position

ALGO_OFF = "algorithmic trading is switched off in MetaTrader 5"


class Check(NamedTuple):
    ok: bool | None  # None: could not be checked now
    text: str
    about: str = "account"  # account, ai, markets or world


class _Ready(BaseModel):
    ready: bool


def _ai(config: Config) -> list[Check]:
    """Every connection answers one tiny question, because a sign-in alone proves little."""
    keys, out = Keys(os.environ.get, config.data_dir), []
    for one in config.ai.connections:
        if not one.enabled:
            continue
        name = f"{PROVIDERS[one.provider].name} {one.model}"
        started = time.monotonic()
        try:
            system = 'This is a connection test. Answer with "ready" set to true.'
            answer = keys.connect(one, 90).fill(system, "Are you there?", _Ready)
        except FatalError as exc:
            out.append(Check(False, f"{name}: {exc}", "ai"))
            continue
        seconds = time.monotonic() - started
        if answer is None:
            out.append(Check(False, f"{name}: the AI declined to answer", "ai"))
        else:
            out.append(Check(True, f"{name}: answered in {seconds:.0f} s", "ai"))
    return out


def _world(config: Config) -> list[Check]:
    """Calendar and headlines. Trading goes on without them, only more carefully."""
    now, news = time.time(), config.brain.news
    calendar = Calendar(news.url, config.data_dir / CALENDAR_FILE)
    calendar.refresh(now)
    found = len(Headlines(config.brain.llm.headline_feeds).items(now))
    return [
        Check(True, "the calendar of events is loaded", "world")
        if calendar.available(now)
        else Check(None, "the calendar of events does not answer right now", "world"),
        Check(True, f"{found} headlines from the last 24 hours", "world")
        if found
        else Check(None, "no source of headlines answers right now", "world"),
    ]


def _balance(config: Config, broker: Broker, account: Account) -> Check:
    """What the owner has open already uses up the limits."""
    foreign = broker.foreign()
    if not foreign:
        return Check(True, "no positions opened by hand")
    risk = exposure(foreign, broker.spec).risk / account.equity if account.equity > 0 else 1.0
    most = config.risk.max_open_positions * config.risk.max_risk_per_trade_pct / 100
    text = f"{len(foreign)} opened by hand, counted as {risk:.1%} risk of at most {most:.1%}"
    return Check(True if risk < most else None, text)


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
    out.append(
        Check(True, "MetaTrader 5 lets robots trade")
        if account.can_trade
        else Check(False, ALGO_OFF)
    )
    out.append(_balance(config, broker, account))
    out += _ai(config)
    if config.brain.jev.enabled:
        out.append(Check(*jev.check(config.brain.jev.route, os.environ.get), "ai"))
    for market in config.markets:
        name = market.symbol
        try:
            spec = broker.spec(name)
        except FatalError as exc:
            out.append(Check(False, str(exc), "markets"))
            continue
        gap = clock_gap(broker, name)
        if gap is None:
            text = f"{name}: market closed, server clock not checked"
            out.append(Check(None, text, "markets"))
        else:
            advice = "" if abs(gap) < 0.05 else "; fix broker.server_offset_hours"
            text = f"{name}: last quote is {gap:+.2f} h from the local clock{advice}"
            out.append(Check(abs(gap) < 0.05, text, "markets"))
        bars = broker.bars(name, market.timeframe, 200)
        size = size_position(spec, account.equity, 2 * atr(bars, 14), 1.0, config.risk)
        if size.volume:
            risk = size.risk_money / account.equity
            text = f"{name}: typical trade {size.volume:g} lot, risk {risk:.2%}"
            out.append(Check(True, text, "markets"))
        else:
            text = f"{name}: typical trade impossible, {size.reason}"
            out.append(Check(False, text, "markets"))
    return out + _world(config)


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
