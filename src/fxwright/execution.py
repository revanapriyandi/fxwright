"""Execution: send orders exactly once and keep the journal in step with the broker."""

from __future__ import annotations

import hashlib
import logging
from collections.abc import Callable

from fxwright.brokers.base import Broker
from fxwright.domain import Order, Position, SendResult, SendStatus, Signal, SymbolSpec, Tick
from fxwright.risk import RiskGuard, Size
from fxwright.store import Store

log = logging.getLogger(__name__)
Notify = Callable[[str], None]

_ATTEMPTS = 3
_GIVE_UP_SECONDS = 120  # an order the broker still does not know after this never arrived


def blocks(guard: RiskGuard, broker: Broker, store: Store, symbol: str) -> list[str]:
    """Every reason not to open a position now, the same for strategies and for the AI."""
    positions = broker.positions()
    found = guard.blocks(broker.account(), positions, broker.now())
    if any(p.symbol == symbol for p in positions):
        found.append(f"there is already a position in {symbol}")
    if store.orders("sending", "unknown"):
        found.append("an earlier order is still unresolved")
    return found


def order_tag(signal: Signal, bar_time: int) -> str:
    """Same signal on the same bar always yields the same tag, even after a restart."""
    key = f"{signal.symbol}|{signal.strategy}|{bar_time}"
    return "fxw-" + hashlib.sha256(key.encode()).hexdigest()[:12]


class Executor:
    def __init__(self, broker: Broker, store: Store, notify: Notify) -> None:
        self._broker = broker
        self._store = store
        self._notify = notify

    @property
    def uncertain(self) -> bool:
        """True while an order's fate is unknown; nothing new may be opened meanwhile."""
        return bool(self._store.orders("sending", "unknown"))

    def open(
        self,
        signal: Signal,
        size: Size,
        tick: Tick,
        spec: SymbolSpec,
        bar_time: int,
        expires: float | None,
        blocks: Callable[[], list[str]] = list,
    ) -> str:
        """Open a position and return a short outcome for the decision log.

        `blocks` is asked again at the last moment: thinking takes time, and the strategies and
        the AI may want to trade at once.
        """
        tag = order_tag(signal, bar_time)
        order = self._order(tag, signal, size, tick, spec)
        with self._store.turn():
            if blocks():
                return "blocked"
            if not self._store.claim(order, signal, size.risk_money, self._broker.now(), expires):
                return "duplicate"

        result = SendResult(SendStatus.RETRY)
        for _ in range(_ATTEMPTS):
            try:
                result = self._broker.send(order)
            except Exception as exc:  # the order may have left before the failure
                result = SendResult(SendStatus.UNKNOWN, message=str(exc))
            if result.status is not SendStatus.RETRY:
                break
            fresh = self._broker.tick(signal.symbol)
            if fresh is not None:
                order = self._order(tag, signal, size, fresh, spec)

        if result.status is SendStatus.FILLED:
            self._store.update_order(
                tag, status="open", ticket=result.ticket, price=result.price, message=result.message
            )
            side = "BUY" if signal.side > 0 else "SELL"
            self._notify(
                f"Opened {side} {signal.symbol} {size.volume:g} lot @ {result.price:g} "
                f"({signal.strategy}, risk {size.risk_money:.2f})"
            )
            return "opened"
        if result.status is SendStatus.UNKNOWN:
            self._store.update_order(tag, status="unknown", message=result.message)
            self._notify(f"Order {tag} has an unknown outcome, reconciling: {result.message}")
            return "unknown"
        self._store.update_order(tag, status="failed", message=result.message)
        self._notify(f"Order for {signal.symbol} rejected: {result.message}")
        return "rejected"

    @staticmethod
    def _order(tag: str, signal: Signal, size: Size, tick: Tick, spec: SymbolSpec) -> Order:
        price = tick.ask if signal.side > 0 else tick.bid
        return Order(
            tag=tag,
            symbol=signal.symbol,
            side=signal.side,
            volume=size.volume,
            sl=spec.round_price(price - signal.side * signal.stop_distance),
            tp=spec.round_price(price + signal.side * signal.target_distance)
            if signal.target_distance
            else 0.0,
        )

    def close(self, position: Position, reason: str) -> None:
        result = self._broker.close_position(position)
        if result.status is SendStatus.FILLED:
            log.info("Closing %s ticket %s: %s", position.symbol, position.ticket, reason)
        else:
            self._notify(f"Could not close {position.symbol} ({reason}): {result.message}")

    def reconcile(self) -> int:
        """Match the journal with the broker, which is always right. Returns trades closed."""
        now = self._broker.now()
        for row in self._store.orders("sending", "unknown"):
            ticket = self._broker.find_ticket(row["tag"], row["created"])
            if ticket is not None:
                self._store.update_order(row["tag"], status="open", ticket=ticket)
                self._notify(f"Order {row['tag']} did reach the broker (ticket {ticket})")
            elif now - row["created"] > _GIVE_UP_SECONDS:
                self._store.update_order(row["tag"], status="failed", message="never arrived")

        positions = {p.ticket: p for p in self._broker.positions()}
        closed = 0
        known = set()
        for row in self._store.orders("open"):
            known.add(row["ticket"])
            if row["ticket"] in positions:
                continue
            trade = self._broker.closed_trade(row["ticket"])
            if trade is None:
                continue  # history can lag behind the position list; try again next step
            self._store.update_order(
                row["tag"],
                status="closed",
                closed=trade.close_time,
                pnl=trade.pnl,
                exit_price=trade.price or None,
            )
            closed += 1
            r = f" ({trade.pnl / row['risk_money']:+.2f}R)" if row["risk_money"] else ""
            self._notify(f"Closed {row['symbol']} {trade.pnl:+.2f}{r}")

        for ticket, p in positions.items():
            if ticket not in known:
                tag = p.tag if p.tag.startswith("fxw-") else f"adopted-{ticket}"
                self._store.adopt(tag, p.symbol, p.side, p.volume, ticket, p.open_time)
                self._notify(f"Adopted {p.symbol} ticket {ticket} missing from the journal")
            if p.sl <= 0:
                self.close(p, "position has no stop loss")
        return closed
