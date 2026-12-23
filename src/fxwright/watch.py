"""What happens on the account besides the bot's own plan: notice it, act safely, write it down.

The broker is always right. Nothing in here waits for an answer from the owner.
"""

from __future__ import annotations

from typing import Any

from fxwright.brain.market_state import atr
from fxwright.brokers.base import Broker
from fxwright.config import Config
from fxwright.domain import Account, Bars, Position, SendStatus, Tick
from fxwright.execution import Executor, Notify
from fxwright.risk import RiskGuard
from fxwright.store import Store

_KEY = "owner_positions"
_JUMP = 3.0  # usual bar ranges away from the last close
_OWNER_STOP = 0.01  # of the price, for a position of the owner without a stop


class Watch:
    def __init__(
        self,
        config: Config,
        broker: Broker,
        store: Store,
        guard: RiskGuard,
        executor: Executor,
        notify: Notify,
    ) -> None:
        self._config, self._broker, self._store = config, broker, store
        self._guard, self._executor, self._notify = guard, executor, notify
        self._jumped: dict[str, int] = {}
        self._is_margin_thin = False

    def _report(self, kind: str, symbol: str, what: str, did: str) -> None:
        self._store.log_incident(self._broker.now(), kind, symbol, what, did)
        self._notify(f"{symbol} {what}. {did}".strip())

    # --- the owner trades too ---
    def owner(self, closing: str) -> list[tuple[str, str]]:
        """`closing` says why the bot closes its own positions right now, if it does.

        Returns what the owner just did: the market, and a sentence about it.
        """
        self._done: list[tuple[str, str]] = []
        now = {str(p.ticket): p for p in self._broker.foreign()}
        seen: dict[str, Any] | None = self._store.get(_KEY)
        state = {t: [p.symbol, p.side, p.volume, p.sl, p.tp] for t, p in now.items()}
        if seen is not None:
            for ticket in state.keys() | seen.keys():
                self._compare(seen.get(ticket), state.get(ticket))
        if state != seen:
            self._store.set(_KEY, state)
        if self._config.team.owner_positions == "manage":
            for position in now.values():
                self._look_after(position, closing)
        return self._done

    def _compare(self, before: list[Any] | None, after: list[Any] | None) -> None:
        if before == after:
            return
        symbol, side, volume, stop, _ = after or before  # type: ignore[misc]
        what = f"{'buy' if side > 0 else 'sell'} {volume:g} lot, opened by hand,"
        did = "It counts in the limits for risk and leverage from now on."
        end = "was closed" if after is None else "is new" if before is None else "was changed"
        self._done.append((symbol, f"{what} {end}"))
        if after is None:
            self._report("owner", symbol, f"{what} was closed", "The limits have more room again.")
        elif before is None:
            if not stop and self._config.team.owner_positions == "count":
                did += " It has no stop loss: better add one. It is counted as a 3% move."
            self._report("owner", symbol, f"{what} is new", did)
        else:
            self._report("owner", symbol, f"{what} was changed", did)

    def _look_after(self, position: Position, closing: str) -> None:
        if closing:
            self._executor.close(position, closing)
            return
        tick = self._broker.tick(position.symbol)
        if position.sl or tick is None:
            return
        price = tick.bid if position.side > 0 else tick.ask
        spec = self._broker.spec(position.symbol)
        stop = spec.round_price(price * (1 - position.side * _OWNER_STOP))
        done = self._broker.protect(position, stop)
        if done.status is SendStatus.FILLED:
            what = "the position opened by hand had no stop loss"
            self._report("owner", position.symbol, what, f"It got one at {stop:g}.")

    # --- money and margin ---
    def money(self, flows: float, account: Account) -> None:
        if flows:
            what = f"{flows:+.2f} {account.currency} moved {'in' if flows > 0 else 'out'}"
            did = "Losses in percent stay as they were, and sizes follow the new equity."
            self._report("cash", "", what, did)
        used = max(account.equity - account.margin_free, 0.0)
        limit = self._config.risk.max_margin_use_pct
        is_thin = account.equity > 0 and used / account.equity * 100 >= limit
        if is_thin and not self._is_margin_thin:
            what = f"{used / account.equity:.0%} of the equity is in use as margin"
            self._report("margin", "", what, "Nothing new opens until it is below the limit.")
        self._is_margin_thin = is_thin

    # --- sudden moves ---
    def has_jumped(self, bars: Bars, tick: Tick | None, symbol: str) -> bool:
        """True once per bar, when the price left its usual range."""
        usual, bar_time = atr(bars, 14), int(bars.time[-1])
        if tick is None or usual <= 0 or self._jumped.get(symbol) == bar_time:
            return False
        move = tick.bid - float(bars.close[-1])
        if abs(move) < _JUMP * usual:
            return False
        self._jumped[symbol] = bar_time
        what = f"the price moved {abs(move) / usual:.1f} usual bars at once"
        did = "Open positions are judged again now. New ones wait until the bar has closed."
        self._report("jump", symbol, what, did)
        return True
