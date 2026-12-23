"""The contract every broker must satisfy. Adding a broker means adding one file."""

from __future__ import annotations

from collections.abc import Callable, Iterable
from typing import TYPE_CHECKING, NamedTuple, Protocol

from fxwright.domain import (
    Account,
    Bars,
    ClosedTrade,
    FatalError,
    Instrument,
    Order,
    Position,
    SendResult,
    SymbolSpec,
    Tick,
)

if TYPE_CHECKING:
    from fxwright.config import Config


class Funds(NamedTuple):
    equity: float
    balance: float
    profits: dict[int, float]  # running result by ticket


class Prices(Protocol):
    """What the screens watch. Never sends an order and never changes an account."""

    def connect(self) -> None: ...
    def close(self) -> None: ...

    def timeframes(self) -> list[str]:
        """Bar lengths this source can show."""

    def catalog(self) -> list[Instrument]:
        """Everything the account offers, with the latest quotes."""

    def quotes(self, symbols: list[str]) -> dict[str, tuple[float, float]]:
        """Bid and ask. Symbols without a quote are left out."""

    def candles(self, symbol: str, timeframe: str, count: int, end: float | None = None) -> Bars:
        """Like `Broker.bars`, but with the bar still forming, or the bars before `end`."""

    def spec(self, symbol: str) -> SymbolSpec: ...

    def ping_ms(self) -> float | None:
        """Time for the broker to answer, when there is one."""

    def funds(self) -> Funds | None:
        """Equity and running results at this moment, when the source knows them."""


class Broker(Protocol):
    """All times are UTC epoch seconds. Transient failures are raised as BrokerError."""

    def connect(self) -> None: ...
    def close(self) -> None: ...
    def now(self) -> float: ...
    def account(self) -> Account: ...
    def spec(self, symbol: str) -> SymbolSpec: ...

    def symbols(self) -> list[str]:
        """Every instrument the account offers, for the setup screen."""

    def tick(self, symbol: str) -> Tick | None:
        """Latest quote, or None when unavailable."""

    def bars(self, symbol: str, timeframe: str, count: int) -> Bars:
        """Closed bars only, oldest first."""

    def positions(self) -> list[Position]:
        """Only positions opened by this bot."""

    def foreign(self) -> list[Position]:
        """Positions of the same account that somebody else opened."""

    def send(self, order: Order) -> SendResult:
        """Open a market position whose SL/TP live on the broker's server."""

    def close_position(self, position: Position) -> SendResult: ...

    def protect(self, position: Position, stop: float) -> SendResult:
        """Give a position a stop loss, and keep its target."""

    def closed_trade(self, ticket: int) -> ClosedTrade | None:
        """Result of a fully closed position, or None when not recorded yet."""

    def find_ticket(self, tag: str, since: float) -> int | None:
        """Look a ticket up by tag, including positions that already closed."""

    def cash_flows(self, since: float) -> dict[int, float]:
        """Deposits (+) and withdrawals (-) after `since`, keyed by a stable id."""

    def prices(self) -> Prices:
        """A source for the screens. It is used by another process than the bot."""


def names_at(offered: list[str], names: Iterable[str], traded: set[str]) -> list[str]:
    """What this broker calls these markets, without the traded ones. Many add a suffix, such as
    EURUSD.m."""
    found = []
    for name in names:
        matches = [symbol for symbol in offered if symbol.startswith(name)]
        if matches and not any(symbol in traded for symbol in matches):
            found.append(min(matches, key=len))
    return found


BrokerFactory = Callable[["Config"], Broker]
_FACTORIES: dict[str, BrokerFactory] = {}


def register_broker(name: str) -> Callable[[BrokerFactory], BrokerFactory]:
    def add(factory: BrokerFactory) -> BrokerFactory:
        _FACTORIES[name] = factory
        return factory

    return add


def create_broker(config: Config) -> Broker:
    try:
        factory = _FACTORIES[config.broker.type]
    except KeyError:
        known = ", ".join(sorted(_FACTORIES))
        raise FatalError(f"Unknown broker '{config.broker.type}'. Available: {known}") from None
    return factory(config)
