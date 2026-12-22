"""Orders by hand. The rules live here."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fxwright.brokers.mt5.desk import MT5Desk, Ticket
from fxwright.config import Config
from fxwright.domain import FatalError, SendResult, SendStatus
from fxwright.web.feed import Feed
from fxwright.web.inputs import number, problem

_KINDS = ("market", "limit", "stop")


class Trading:
    def __init__(self, feed: Feed, read_config: Callable[[], Config]) -> None:
        self._feed, self._read_config = feed, read_config

    # --- reading ---
    def account(self) -> dict[str, Any]:
        return self._feed.desk(
            lambda desk: {
                "account": desk.account(),
                "positions": desk.positions(),
                "pending": desk.pending(),
            }
        )

    def history(self, days: float) -> dict[str, Any]:
        return dict(self._feed.desk(lambda desk: desk.history(min(max(days, 1), 3650))))

    def log(self, source: str) -> list[dict[str, Any]]:
        if source == "experts":
            return self._feed.desk(lambda desk: desk.log("experts"))
        return self._feed.desk(lambda desk: desk.log("terminal"))

    # --- acting ---
    def check(self, body: dict[str, Any]) -> dict[str, Any]:
        """What an order would risk. Nothing is sent."""
        ticket = _ticket(body)
        quote = self._feed.live([ticket.symbol])["quotes"].get(ticket.symbol)
        if quote is None:
            raise FatalError("The market is closed.")
        bid, ask = quote
        entry = ticket.price if ticket.kind != "market" else (ask if ticket.side > 0 else bid)
        spec = self._feed.spec(ticket.symbol)
        account = self._feed.desk(lambda desk: desk.account())
        config = self._read_config()
        self._demand(ticket, entry, bid if ticket.side > 0 else ask)
        risk = spec.money(abs(entry - ticket.sl), ticket.volume)
        share = risk / account["equity"] * 100 if account["equity"] > 0 else 100.0
        steps = ticket.volume / spec.volume_step
        if (
            not spec.volume_min <= ticket.volume <= spec.volume_max
            or abs(steps - round(steps)) > 1e-6
        ):
            raise problem("volume", f"use {spec.volume_min:g} to {spec.volume_max:g} lots")
        if account["is_demo"] != (config.mode == "demo"):
            raise FatalError("The open account is not of the kind chosen in the settings.")
        return {
            "entry": entry,
            "risk_money": risk,
            "risk_pct": share,
            "reward_money": spec.money(abs(ticket.tp - entry), ticket.volume)
            if ticket.tp
            else None,
            "cap_pct": config.risk.max_risk_per_trade_pct,
            "above_cap": share > config.risk.max_risk_per_trade_pct,
            "is_demo": account["is_demo"],
            "currency": account["currency"],
        }

    @staticmethod
    def _demand(ticket: Ticket, entry: float, leaving: float) -> None:
        """A stop loss is not optional, not even by hand."""
        side = ticket.side
        if not ticket.sl:
            raise problem("sl", "a stop loss is required")
        reference = entry if ticket.kind != "market" else leaving
        if side * (reference - ticket.sl) <= 0:
            raise problem("sl", "the stop is on the wrong side of the price")
        if ticket.tp and side * (ticket.tp - entry) <= 0:
            raise problem("tp", "the target is on the wrong side of the price")

    def place(self, body: dict[str, Any]) -> dict[str, Any]:
        found = self.check(body)
        if found["above_cap"] and body.get("accept_risk") is not True:
            raise problem("volume", f"risks {found['risk_pct']:.1f}%, above your cap")
        return self._act(lambda desk: desk.place(_ticket(body)))

    def change(self, body: dict[str, Any]) -> dict[str, Any]:
        """Close or modify a position, or cancel a waiting order."""
        ticket, action = int(number(body, "ticket")), body.get("action")
        if action == "close":
            volume = number(body, "volume") if body.get("volume") else None
            return self._act(lambda desk: desk.close(ticket, volume))
        if action == "cancel":
            return self._act(lambda desk: desk.cancel(ticket))
        if action == "modify":
            sl, tp = number(body, "sl"), number(body, "tp", 0)
            if sl <= 0:
                raise problem("sl", "a stop loss is required")
            return self._act(lambda desk: desk.modify(ticket, sl, tp))
        raise problem("action", "unknown action")

    def _act(self, work: Callable[[MT5Desk], SendResult]) -> dict[str, Any]:
        result = self._feed.desk(work)
        if result.status is SendStatus.UNKNOWN:
            raise FatalError(f"The answer was lost. Look at your positions first. {result.message}")
        if result.status is not SendStatus.FILLED:
            raise FatalError(f"The broker refused: {result.message}")
        return {"ticket": result.ticket, "price": result.price}


def _ticket(body: dict[str, Any]) -> Ticket:
    side, kind = body.get("side"), body.get("kind", "market")
    if side not in (1, -1) or kind not in _KINDS or not isinstance(body.get("symbol"), str):
        raise problem("side", "choose a market, a direction and a kind of order")
    price = number(body, "price", 0)
    if kind != "market" and price <= 0:
        raise problem("price", "a price is required")
    return Ticket(
        symbol=body["symbol"],
        side=side,
        volume=number(body, "volume"),
        kind=kind,
        price=price,
        sl=number(body, "sl", 0),
        tp=number(body, "tp", 0),
    )
