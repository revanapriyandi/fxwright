"""MetaTrader 5 adapter.

The official `MetaTrader5` package exists for Windows Python only and talks to a terminal on the
same machine. On Linux, run this bot with Windows Python inside the terminal's Wine prefix.
"""

from __future__ import annotations

import os
import time
from typing import Any

import numpy as np

from fxwright.brokers.base import register_broker
from fxwright.brokers.mt5.clock import ServerClock
from fxwright.brokers.mt5.codes import DONE, REJECTED, RETRY
from fxwright.brokers.mt5.desk import MT5Desk
from fxwright.brokers.mt5.discover import mask
from fxwright.brokers.mt5.prices import MT5Prices
from fxwright.brokers.mt5.swaps import nightly
from fxwright.config import BrokerConfig, Config
from fxwright.domain import (
    Account,
    Bars,
    BrokerError,
    ClosedTrade,
    FatalError,
    Order,
    Position,
    SendResult,
    SendStatus,
    SymbolSpec,
    Tick,
)

_FOK, _IOC = 1, 2  # SYMBOL_FILLING_MODE bits
_FLOW_DEALS = {2, 3, 4, 5, 6}  # DEAL_TYPE_BALANCE, CREDIT, CHARGE, CORRECTION, BONUS
_EXIT_ENTRIES = {1, 2, 3}  # DEAL_ENTRY_OUT, INOUT, OUT_BY


class MT5Broker:
    def __init__(self, config: BrokerConfig, module: Any = None) -> None:
        self._cfg = config
        self._mt5 = module
        self.clock = ServerClock(config.server_timezone, config.server_offset_hours)

    # --- connection ---
    def connect(self) -> None:
        if self._mt5 is None:
            try:
                import MetaTrader5  # type: ignore[import-not-found,unused-ignore]
            except ImportError as exc:
                raise FatalError(
                    "The MetaTrader5 package is missing. Run `fxwright add mt5` "
                    "with Windows Python (on Linux: Windows Python inside Wine)."
                ) from exc
            self._mt5 = MetaTrader5
        kwargs: dict[str, Any] = {"timeout": 60_000}
        login = os.environ.get("FXWRIGHT_MT5_LOGIN")
        if login:
            password = os.environ.get("FXWRIGHT_MT5_PASSWORD")
            if not password or not self._cfg.server:
                raise FatalError("MT5 login needs FXWRIGHT_MT5_PASSWORD and broker.server.")
            kwargs |= {"login": int(login), "password": password, "server": self._cfg.server}
        args = (self._cfg.terminal_path,) if self._cfg.terminal_path else ()
        if not self._mt5.initialize(*args, **kwargs):
            raise BrokerError(f"MT5 connection failed: {self._mt5.last_error()}")
        account = self._need(self._mt5.account_info(), "account_info")
        if login and account.login != int(login):
            raise FatalError(
                "The MT5 terminal is logged in to a different account than configured."
            )

    def close(self) -> None:
        if self._mt5 is not None:
            self._mt5.shutdown()

    # --- for the screens ---
    @property
    def module(self) -> Any:
        return self._mt5

    def need(self, function: str) -> Any:
        """Call a function of the module without arguments. No answer is an error."""
        return self._need(getattr(self._mt5, function)(), function)

    def prices(self) -> MT5Prices:
        return MT5Prices(self)

    def desk(self) -> MT5Desk:
        return MT5Desk(self, self._cfg.magic)

    def _need(self, value: Any, what: str) -> Any:
        if value is None:
            raise BrokerError(f"MT5 {what} failed: {self._mt5.last_error()}")
        return value

    # --- data ---
    def now(self) -> float:
        return time.time()

    def account(self) -> Account:
        a = self._need(self._mt5.account_info(), "account_info")
        terminal = self._need(self._mt5.terminal_info(), "terminal_info")
        return Account(
            a.balance,
            a.equity,
            a.margin_free,
            a.currency,
            is_demo=a.trade_mode == 0,
            can_trade=terminal.trade_allowed
            and not terminal.tradeapi_disabled
            and a.trade_allowed
            and a.trade_expert,
            server=a.server,
            login=mask(a.login),
            ping_ms=terminal.ping_last / 1000 or None,  # reported in microseconds
        )

    def _symbol(self, symbol: str) -> Any:
        info = self._mt5.symbol_info(symbol)
        if info is None:
            raise FatalError(f"Symbol {symbol} does not exist at this broker. Check its suffix.")
        if not info.visible and not self._mt5.symbol_select(symbol, True):
            raise BrokerError(f"Symbol {symbol} could not be added to Market Watch")
        return info

    def spec(self, symbol: str) -> SymbolSpec:
        s = self._symbol(symbol)
        tick_size = s.trade_tick_size or s.point
        tick_value = s.trade_tick_value_loss or s.trade_tick_value
        swap_long, swap_short = nightly(s, tick_size, tick_value)
        return SymbolSpec(
            name=symbol,
            tick_size=tick_size,
            tick_value=tick_value,
            volume_min=s.volume_min,
            volume_step=s.volume_step,
            volume_max=s.volume_max,
            min_stop_distance=max(s.trade_stops_level, s.trade_freeze_level) * s.point,
            swap_long=swap_long,
            swap_short=swap_short,
        )

    def symbols(self) -> list[str]:
        return [s.name for s in self._need(self._mt5.symbols_get(), "symbols_get")]

    def tick(self, symbol: str) -> Tick | None:
        self._symbol(symbol)
        t = self._mt5.symbol_info_tick(symbol)
        if t is None or t.bid <= 0 or t.ask <= 0:
            return None
        return Tick(self.clock.to_utc(t.time), t.bid, t.ask)

    def bars(self, symbol: str, timeframe: str, count: int) -> Bars:
        # Position 0 is the bar still forming, so start at 1.
        return self.rates(symbol, timeframe, count, 1)

    def rates(
        self, symbol: str, timeframe: str, count: int, first: int, end: float | None = None
    ) -> Bars:
        """Bars from position `first` backwards, or the ones that opened before `end`."""
        info = self._symbol(symbol)
        frame = getattr(self._mt5, f"TIMEFRAME_{timeframe}")
        if end is None:
            rows = self._mt5.copy_rates_from_pos(symbol, frame, first, count)
        else:
            rows = self._mt5.copy_rates_from(symbol, frame, self.clock.server_date(end), count)
        r = self._need(rows, "copy_rates")
        return Bars(
            time=self.clock.bars_to_utc(r["time"].astype(np.int64)),
            open=r["open"].astype(float),
            high=r["high"].astype(float),
            low=r["low"].astype(float),
            close=r["close"].astype(float),
            spread=r["spread"].astype(float) * info.point,
            volume=r["tick_volume"].astype(float) if "tick_volume" in r.dtype.names else None,
        )

    def positions(self) -> list[Position]:
        return self._positions(is_mine=True)

    def foreign(self) -> list[Position]:
        return self._positions(is_mine=False)

    def _positions(self, is_mine: bool) -> list[Position]:
        rows = self._need(self._mt5.positions_get(), "positions_get")
        return [
            Position(
                ticket=p.ticket,
                symbol=p.symbol,
                side=1 if p.type == 0 else -1,
                volume=p.volume,
                open_price=p.price_open,
                open_time=self.clock.to_utc(p.time),
                sl=p.sl,
                tp=p.tp,
                tag=p.comment,
                profit=p.profit + p.swap,
            )
            for p in rows
            if (p.magic == self._cfg.magic) is is_mine
        ]

    # --- execution ---
    def send(self, order: Order) -> SendResult:
        tick = self.tick(order.symbol)
        if tick is None:
            return SendResult(SendStatus.RETRY, message="no quote")
        request = self.deal(order.symbol, order.side, order.volume, tick) | {
            "sl": order.sl,
            "tp": order.tp,
            "comment": order.tag,
        }
        check = self._mt5.order_check(request)
        if check is None:
            return SendResult(SendStatus.REJECTED, message=f"order_check: {self._mt5.last_error()}")
        if check.retcode != 0:
            return SendResult(SendStatus.REJECTED, message=f"{check.retcode} {check.comment}")
        return self.submit(request)

    def close_position(self, position: Position) -> SendResult:
        tick = self.tick(position.symbol)
        if tick is None:
            return SendResult(SendStatus.RETRY, message="no quote")
        request = self.deal(position.symbol, -position.side, position.volume, tick)
        return self.submit(request | {"position": position.ticket, "comment": position.tag})

    def protect(self, position: Position, stop: float) -> SendResult:
        return self.desk().modify(position.ticket, stop, position.tp)

    def deal(self, symbol: str, side: int, volume: float, tick: Tick) -> dict[str, Any]:
        mt5, modes = self._mt5, self._symbol(symbol).filling_mode
        filling = (
            mt5.ORDER_FILLING_IOC
            if modes & _IOC
            else mt5.ORDER_FILLING_FOK
            if modes & _FOK
            else mt5.ORDER_FILLING_RETURN
        )
        return {
            "action": mt5.TRADE_ACTION_DEAL,
            "symbol": symbol,
            "volume": volume,
            "type": mt5.ORDER_TYPE_BUY if side > 0 else mt5.ORDER_TYPE_SELL,
            "price": tick.ask if side > 0 else tick.bid,
            "deviation": self._cfg.deviation_points,
            "magic": self._cfg.magic,
            "type_time": mt5.ORDER_TIME_GTC,
            "type_filling": filling,
        }

    def submit(self, request: dict[str, Any]) -> SendResult:
        r = self._mt5.order_send(request)
        if r is None:
            return SendResult(SendStatus.UNKNOWN, message=str(self._mt5.last_error()))
        message = f"{r.retcode} {r.comment}"
        if r.retcode in DONE:
            return SendResult(
                SendStatus.FILLED, r.order, r.price or request.get("price", 0.0), message
            )
        if r.retcode in RETRY:
            return SendResult(SendStatus.RETRY, message=message)
        if r.retcode in REJECTED:
            return SendResult(SendStatus.REJECTED, message=message)
        return SendResult(SendStatus.UNKNOWN, message=message)

    # --- history ---
    def closed_trade(self, ticket: int) -> ClosedTrade | None:
        deals = self._need(self._mt5.history_deals_get(position=ticket), "history_deals_get")
        exits = [d for d in deals if d.entry in _EXIT_ENTRIES]
        volume_in = sum(d.volume for d in deals if d.entry == 0)
        if not exits or sum(d.volume for d in exits) + 1e-9 < volume_in:
            return None
        pnl = sum(d.profit + d.commission + d.swap + getattr(d, "fee", 0.0) for d in deals)
        last = max(exits, key=lambda d: d.time)
        return ClosedTrade(ticket, pnl, self.clock.to_utc(last.time), last.price)

    def deals(self, since: float) -> Any:
        # Pad the upper bound by a day so clock skew never cuts off the newest deals.
        start, end = self.clock.server_date(since), self.clock.server_date(time.time() + 86_400)
        return self._need(self._mt5.history_deals_get(start, end), "history_deals_get")

    def find_ticket(self, tag: str, since: float) -> int | None:
        for p in self.positions():
            if p.tag == tag:
                return p.ticket
        for d in self.deals(since - 60):
            if d.comment == tag and d.magic == self._cfg.magic and d.entry == 0:
                return int(d.position_id)
        return None

    def cash_flows(self, since: float) -> dict[int, float]:
        return {d.ticket: d.profit for d in self.deals(since) if d.type in _FLOW_DEALS}


@register_broker("mt5")
def _create(config: Config) -> MT5Broker:
    return MT5Broker(config.broker)
