"""The whole MetaTrader 5 account for a person at the screen: every position, order and deal.

The bot itself only sees its own trades. Orders from here carry another magic number, so the bot
never touches them.
"""

from __future__ import annotations

import time
from collections import defaultdict
from pathlib import Path
from typing import TYPE_CHECKING, Any, Literal, NamedTuple

from fxwright.domain import FatalError, SendResult, SendStatus

if TYPE_CHECKING:
    from fxwright.brokers.mt5.adapter import MT5Broker

DAY = 86_400
Kind = Literal["market", "limit", "stop"]
_KINDS = {2: "buy limit", 3: "sell limit", 4: "buy stop", 5: "sell stop"}
_OUT = (1, 2, 3)  # DEAL_ENTRY_OUT, INOUT, OUT_BY
_TRADE_DEALS = (0, 1)  # DEAL_TYPE_BUY and SELL; the others move money
_CREDIT_DEAL = 3  # DEAL_TYPE_CREDIT lends equity without touching the balance
_LOG_BYTES = 200_000


class Ticket(NamedTuple):
    """An order as a person fills it in."""

    symbol: str
    side: int  # +1 buy, -1 sell
    volume: float
    kind: Kind = "market"
    price: float = 0.0  # for limit and stop orders
    sl: float = 0.0
    tp: float = 0.0


class MT5Desk:
    def __init__(self, broker: MT5Broker, magic: int) -> None:
        self._broker, self._bot_magic, self._magic = broker, magic, magic + 1

    @property
    def _mt5(self) -> Any:
        return self._broker.module

    # --- reading ---
    def account(self) -> dict[str, Any]:
        a, t = self._broker.need("account_info"), self._broker.need("terminal_info")
        return {
            "is_demo": a.trade_mode == 0,
            "company": a.company,
            "server": a.server,
            "currency": a.currency,
            "leverage": a.leverage,
            "equity": a.equity,
            "balance": a.balance,
            "credit": a.credit,
            "margin": a.margin,
            "margin_free": a.margin_free,
            "margin_level": a.margin_level,
            "margin_call": a.margin_so_call,
            "margin_stop_out": a.margin_so_so,
            "is_hedging": a.margin_mode == 2,
            "can_trade": t.trade_allowed and a.trade_allowed and a.trade_expert,
            "build": t.build,
            "ping_ms": t.ping_last / 1000,
        }

    def _owner(self, magic: int) -> str:
        return {self._bot_magic: "bot", self._magic: "you", 0: "you"}.get(magic, "other")

    def positions(self) -> list[dict[str, Any]]:
        return [
            {
                "ticket": p.ticket,
                "symbol": p.symbol,
                "side": 1 if p.type == 0 else -1,
                "volume": p.volume,
                "price": p.price_open,
                "now": p.price_current,
                "sl": p.sl or None,
                "tp": p.tp or None,
                "profit": p.profit,
                "swap": p.swap,
                "opened": self._broker.clock.to_utc(p.time),
                "owner": self._owner(p.magic),
                "comment": p.comment,
            }
            for p in self._broker.need("positions_get")
        ]

    def pending(self) -> list[dict[str, Any]]:
        return [
            {
                "ticket": o.ticket,
                "symbol": o.symbol,
                "kind": _KINDS.get(o.type, "other"),
                "side": -1 if o.type in (3, 5) else 1,
                "volume": o.volume_current,
                "price": o.price_open,
                "now": o.price_current,
                "sl": o.sl or None,
                "tp": o.tp or None,
                "created": self._broker.clock.to_utc(o.time_setup),
                "owner": self._owner(o.magic),
            }
            for o in self._broker.need("orders_get")
        ]

    def history(self, days: float) -> dict[str, list[dict[str, Any]]]:
        """Closed positions, put together from their deals, and all that moved the balance."""
        deals = self._broker.deals(time.time() - days * DAY)
        parts: dict[int, list[Any]] = defaultdict(list)
        for deal in deals:
            if deal.type in _TRADE_DEALS:
                parts[deal.position_id].append(deal)
        closed = [row for group in parts.values() if (row := self._closed(group))]
        ledger = [self._entry(d) for d in deals if d.type != _CREDIT_DEAL]
        return {
            "trades": sorted(closed, key=lambda row: -row["closed"]),
            "ledger": sorted(
                (row for row in ledger if row["result"] or row["swap"] or row["costs"]),
                key=lambda row: -row["time"],
            ),
        }

    def _entry(self, deal: Any) -> dict[str, Any]:
        """A line of the ledger. The three amounts together are what the balance changed by."""
        return {
            "ticket": deal.ticket,
            "time": self._broker.clock.to_utc(deal.time),
            "kind": "trade" if deal.type in _TRADE_DEALS else "money",
            "symbol": deal.symbol,
            "result": deal.profit,
            "swap": deal.swap,
            "costs": deal.commission + getattr(deal, "fee", 0.0),
            "comment": deal.comment,
        }

    def _closed(self, deals: list[Any]) -> dict[str, Any] | None:
        entries = [d for d in deals if d.entry == 0]
        exits = [d for d in deals if d.entry in _OUT]
        if not entries or not exits:
            return None  # still open, or opened before the period
        first, last = entries[0], max(exits, key=lambda d: d.time)
        volume = sum(d.volume for d in exits)
        costs = sum(d.commission + getattr(d, "fee", 0.0) for d in deals)
        swap, gross = sum(d.swap for d in deals), sum(d.profit for d in deals)
        return {
            "ticket": first.position_id,
            "symbol": first.symbol,
            "side": 1 if first.type == 0 else -1,
            "volume": volume,
            "price": first.price,
            "exit_price": sum(d.price * d.volume for d in exits) / volume,
            "opened": self._broker.clock.to_utc(first.time),
            "closed": self._broker.clock.to_utc(last.time),
            "pnl": gross + swap + costs,
            "swap": swap,
            "costs": costs,
            "owner": self._owner(first.magic),
            "comment": last.comment or first.comment,
        }

    def log(self, source: Literal["terminal", "experts"]) -> list[dict[str, Any]]:
        """Today's journal of the terminal or of its robots, newest first."""
        root = Path(self._broker.need("terminal_info").data_path)
        folder = root / "logs" if source == "terminal" else root / "MQL5" / "Logs"
        files = sorted(folder.glob("2*.log"))  # named by date, such as 20261222.log
        if not files:
            return []
        with files[-1].open("rb") as file:
            start = max(files[-1].stat().st_size - _LOG_BYTES, 0)
            file.seek(start - start % 2)  # two bytes per letter
            text = file.read().decode("utf-16-le", "replace").lstrip("\ufeff")
        rows = [line.split("\t") for line in text.splitlines()]
        return [
            {"level": row[1], "time": row[2], "source": row[3], "text": "\t".join(row[4:])}
            for row in reversed(rows)
            if len(row) >= 5
        ][:1000]

    # --- acting ---
    def place(self, ticket: Ticket) -> SendResult:
        mt5, spec = self._mt5, self._broker.spec(ticket.symbol)
        tick = self._broker.tick(ticket.symbol)
        if tick is None:
            return SendResult(SendStatus.REJECTED, message="market closed")
        request = self._broker.deal(ticket.symbol, ticket.side, ticket.volume, tick) | {
            "magic": self._magic,
            "sl": spec.round_price(ticket.sl),
            "tp": spec.round_price(ticket.tp),
            "comment": "fxw-manual",
        }
        if ticket.kind != "market":
            way = "BUY" if ticket.side > 0 else "SELL"
            request |= {
                "action": mt5.TRADE_ACTION_PENDING,
                "type": getattr(mt5, f"ORDER_TYPE_{way}_{ticket.kind.upper()}"),
                "price": spec.round_price(ticket.price),
                "type_filling": mt5.ORDER_FILLING_RETURN,
            }
        return self._broker.submit(request)

    def _position(self, ticket: int) -> Any:
        found = self._mt5.positions_get(ticket=ticket)
        if not found:
            raise FatalError("This position is already closed.")
        return found[0]

    def close(self, ticket: int, volume: float | None = None) -> SendResult:
        p = self._position(ticket)
        tick = self._broker.tick(p.symbol)
        if tick is None:
            return SendResult(SendStatus.REJECTED, message="market closed")
        side = -1 if p.type == 0 else 1
        amount = min(volume or p.volume, p.volume)
        request = self._broker.deal(p.symbol, side, amount, tick)
        extra = {"position": ticket, "magic": p.magic, "comment": "fxw-manual close"}
        return self._broker.submit(request | extra)

    def modify(self, ticket: int, sl: float, tp: float) -> SendResult:
        p = self._position(ticket)
        spec = self._broker.spec(p.symbol)
        return self._broker.submit(
            {
                "action": self._mt5.TRADE_ACTION_SLTP,
                "symbol": p.symbol,
                "position": ticket,
                "sl": spec.round_price(sl),
                "tp": spec.round_price(tp),
            }
        )

    def cancel(self, ticket: int) -> SendResult:
        return self._broker.submit({"action": self._mt5.TRADE_ACTION_REMOVE, "order": ticket})
