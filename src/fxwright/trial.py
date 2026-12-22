"""Prove that orders work: open the smallest possible trade in a demo account and close it."""

from __future__ import annotations

import time
from collections.abc import Callable

from fxwright.brain.market_state import atr
from fxwright.brokers.base import Broker
from fxwright.checks import ALGO_OFF, Check
from fxwright.config import Config
from fxwright.domain import ClosedTrade, FatalError, Order, Position, SendResult, SendStatus

_ATTEMPTS = 3
_HISTORY_SECONDS = 15  # the history of a broker can lag behind its positions


def run(config: Config, broker: Broker) -> list[Check]:
    """Expects a connected broker. Uses the very calls that the bot trades with."""
    account = broker.account()
    if config.mode != "demo" or not account.is_demo:
        raise FatalError("A test order is only allowed in a demo account.")
    if not account.can_trade:
        return [Check(False, ALGO_OFF)]

    order = _smallest(broker, config.markets[0].symbol)
    if order is None:
        return [Check(None, f"{config.markets[0].symbol}: market closed, no order sent")]
    started = broker.now()
    opened = _insist(lambda: broker.send(order))
    if opened.status is SendStatus.UNKNOWN:  # it may have arrived, so look before giving up
        ticket = broker.find_ticket(order.tag, started)
    else:
        ticket = opened.ticket if opened.status is SendStatus.FILLED else None
    if ticket is None:
        return [Check(False, f"{order.symbol}: test order refused, {opened.message}")]
    out = [Check(True, f"{order.symbol}: opened {order.volume:g} lot at {opened.price:g}")]

    position = _find(broker, order.tag)
    if position is None:
        return [*out, Check(False, f"{order.symbol}: ticket {ticket} is not in the position list")]
    protected = position.sl > 0 and position.tp > 0
    out.append(Check(protected, f"{order.symbol}: stop and target are stored at the broker"))
    closed = _insist(lambda: broker.close_position(position))
    if closed.status is not SendStatus.FILLED:
        text = f"{order.symbol}: close ticket {position.ticket} by hand, {closed.message}"
        return [*out, Check(False, text)]
    trade = _result(broker, position.ticket)
    if trade is None:
        return [*out, Check(None, f"{order.symbol}: closed, the result is not in the history yet")]
    return [*out, Check(True, f"{order.symbol}: closed again, result {trade.pnl:+.2f}")]


def _smallest(broker: Broker, symbol: str) -> Order | None:
    tick, spec = broker.tick(symbol), broker.spec(symbol)
    if tick is None:
        return None
    distance = max(
        2 * atr(broker.bars(symbol, "H1", 50), 14), 2 * spec.min_stop_distance, 10 * tick.spread
    )
    return Order(
        tag=f"fxw-trial-{int(broker.now())}",
        symbol=symbol,
        side=1,
        volume=spec.volume_min,
        sl=spec.round_price(tick.ask - distance),
        tp=spec.round_price(tick.ask + distance),
    )


def _insist(send: Callable[[], SendResult]) -> SendResult:
    """Only a certain refusal at an old price is worth another try, never an unknown outcome."""
    result = send()
    for _ in range(_ATTEMPTS - 1):
        if result.status is not SendStatus.RETRY:
            break
        time.sleep(0.5)
        result = send()
    return result


def _find(broker: Broker, tag: str) -> Position | None:
    for _ in range(10):
        found = next((p for p in broker.positions() if p.tag == tag), None)
        if found:
            return found
        time.sleep(0.3)
    return None


def _result(broker: Broker, ticket: int) -> ClosedTrade | None:
    deadline = time.monotonic() + _HISTORY_SECONDS
    while (trade := broker.closed_trade(ticket)) is None and time.monotonic() < deadline:
        time.sleep(0.5)
    return trade
