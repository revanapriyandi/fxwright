"""Execution: send orders exactly once and keep the journal in step with the broker."""

from __future__ import annotations

import hashlib
import logging
import math
from collections.abc import Callable
from typing import Any

from fxwright.brokers.base import Broker
from fxwright.config import Config
from fxwright.domain import Order, Position, SendResult, SendStatus, Signal, SymbolSpec, Tick
from fxwright.risk import RiskGuard, Size, currency_room, exposure, size_position
from fxwright.store import Store

log = logging.getLogger(__name__)
Notify = Callable[[str], None]

_ATTEMPTS = 3
_GIVE_UP_SECONDS = 120  # an order the broker still does not know after this never arrived


def blocks(guard: RiskGuard, broker: Broker, store: Store, symbol: str) -> list[str]:
    """Every reason not to open a position now, the same for strategies and for the AI."""
    positions = broker.positions()
    now = broker.now()
    found = guard.blocks(broker.account(), positions, now) + guard.blocks_market(symbol, now)
    if any(p.symbol == symbol for p in positions):
        found.append(f"there is already a position in {symbol}")
    if store.orders("sending", "unknown"):
        found.append("an earlier order is still unresolved")
    equity = broker.account().equity
    risk = exposure([*positions, *broker.foreign()], broker.spec).risk
    if equity > 0 and risk / equity * 100 >= guard.most_open_risk_pct:
        found.append(
            f"open positions already risk {risk / equity:.1%}, the limit is "
            f"{guard.most_open_risk_pct:g}%"
        )
    return found


def size_for(
    config: Config, broker: Broker, guard: RiskGuard, signal: Signal, share: float, price: float
) -> Size:
    """The volume that fits next to everything that is open, the owner's positions included."""
    spec, equity = broker.spec(signal.symbol), broker.account().equity
    open_now = [*broker.positions(), *broker.foreign()]
    now = exposure(open_now, broker.spec)
    # One currency never carries more than the most that a single trade may risk.
    most = equity * config.risk.max_risk_per_trade_pct / 100
    per_currency = currency_room(signal.symbol, signal.side, open_now, broker.spec, most)
    worth = spec.money(price, 1.0)  # of one lot
    left = config.risk.max_leverage * equity - now.notional
    return size_position(
        spec,
        equity,
        signal.stop_distance,
        share,
        config.risk,
        config.costs.commission_per_lot,
        scale=guard.scale,
        room=min(max(equity * guard.most_open_risk_pct / 100 - now.risk, 0.0), per_currency),
        most=max(left, 0.0) / worth if worth > 0 else math.inf,
    )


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
            did = "Looks the order up at the broker first. Nothing is sent again meanwhile."
            what = f"no reply to an order: {result.message}"
            self._store.log_incident(self._broker.now(), "lost reply", signal.symbol, what, did)
            return "unknown"
        self._store.update_order(tag, status="failed", message=result.message)
        self._notify(f"Order for {signal.symbol} rejected: {result.message}")
        what = f"the broker rejected an order: {result.message}"
        did = "No trade. The next bar is judged afresh."
        self._store.log_incident(self._broker.now(), "rejected", signal.symbol, what, did)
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

        for row in self._store.orders("open"):
            if (p := positions.get(row["ticket"])) is not None:
                self._notice_changes(row, p)

        for ticket, p in positions.items():
            if ticket not in known:
                tag = p.tag if p.tag.startswith("fxw-") else f"adopted-{ticket}"
                self._store.adopt(tag, p.symbol, p.side, p.volume, ticket, p.open_time)
                self._notify(f"Adopted {p.symbol} ticket {ticket} missing from the journal")
            if p.sl <= 0:
                self.close(p, "position has no stop loss")
        return closed

    def _notice_changes(self, row: Any, p: Position) -> None:
        """The broker is right: a position somebody changed is journalled as it is now."""
        tick = self._broker.spec(p.symbol).tick_size
        if abs(p.volume - row["volume"]) > 1e-9:
            self._store.update_order(row["tag"], volume=p.volume)
            is_new = row["ticket"] and self._broker.now() - row["created"] < _GIVE_UP_SECONDS
            what = "filled only in part" if is_new else "changed in size"
            self._report(p.symbol, "volume", f"{what}: {row['volume']:g} to {p.volume:g} lot")
            if is_new and row["volume"]:  # a smaller trade also risks less
                risk = row["risk_money"] * p.volume / row["volume"]
                self._store.update_order(row["tag"], risk_money=risk)
        for name, value in (("sl", p.sl), ("tp", p.tp)):
            before = row[name]
            if before is not None and abs(value - before) > 1.5 * tick:
                self._store.update_order(row["tag"], **{name: value})
                label = "stop" if name == "sl" else "target"
                self._report(p.symbol, "changed", f"{label} moved: {before:g} to {value:g}")

    def _report(self, symbol: str, kind: str, what: str) -> None:
        did = "The journal and all limits follow the position as it is now."
        self._store.log_incident(self._broker.now(), kind, symbol, what, did)
        self._notify(f"{symbol} {what}")
