"""One trading step. The same class drives the backtest, demo and live modes."""

from __future__ import annotations

import logging
from collections.abc import Callable

from fxwright.brain.briefing import gather
from fxwright.brain.core import Brain
from fxwright.brain.experience import Bet, is_failing, judge, outcome
from fxwright.brain.market_state import CONTEXT_BARS
from fxwright.brain.mind import Answer, Mind
from fxwright.brokers.base import Broker
from fxwright.config import Config, MarketConfig
from fxwright.domain import TIMEFRAMES, Account, Bars, Decision, FatalError, Position, Tick
from fxwright.execution import Executor, Notify, blocks
from fxwright.intent import LEAST_SHARE, STRATEGY, Intent, mandate, record, to_signal
from fxwright.lessons import recall
from fxwright.risk import RiskGuard, size_position, weekend_near
from fxwright.store import Store

log = logging.getLogger(__name__)
Observer = Callable[[MarketConfig, Bars, str], None]

_QUOTE_AGE = 60  # seconds; an older quote is not good enough to open a position
_CLOSE_QUOTE_AGE = 300
_LARGER = {"M5": "H1", "M15": "H1", "M30": "H4", "H1": "H4", "H4": "D1", "D1": "D1"}
_OLDEST_THOUGHT = 0.5  # of a bar; a later answer is about another market


class Engine:
    def __init__(
        self,
        config: Config,
        broker: Broker,
        store: Store,
        brain: Brain,
        notify: Notify,
        observer: Observer = lambda market, bars, outcome: None,
        mind: Mind | None = None,
    ) -> None:
        self.config = config
        self.broker = broker
        self.store = store
        self.brain = brain
        self.guard = RiskGuard(config.risk, store)
        self.executor = Executor(broker, store, notify)
        self._notify = notify
        self._observer = observer  # told about every new bar and its outcome
        self._last_bar: dict[str, int] = {}
        self._mind = mind  # None: the strategies decide, as in every test on the past
        self._asked: dict[str, tuple[MarketConfig, Bars]] = {}
        self._is_mind_silent = False

    def step(self) -> Account:
        now = self.broker.now()
        flows = self._new_cash_flows(now)
        account = self.broker.account()
        if account.is_demo != (self.config.mode == "demo"):
            kind = "demo" if account.is_demo else "real"
            raise FatalError(f"mode is '{self.config.mode}' but the broker account is {kind}")

        was_halted = self.guard.halted
        self.guard.update(account, now, flows)
        if self.guard.halted and not was_halted:
            self._notify(f"TRADING HALTED: {self.guard.halted}. Run `fxwright resume` to restart.")
        if self.executor.reconcile():
            self.refresh_suspensions()

        positions = self.broker.positions()
        self._manage(positions, account, now)
        for answer in self._mind.answers() if self._mind else ():
            self._follow(answer, now)
        for market in self.config.markets:
            self._consider(market, account, now)
        return account

    def _new_cash_flows(self, now: float) -> float:
        state = self.store.get("cash_flows")
        # Look back a day past the last check so clock skew cannot hide a deposit.
        flows = self.broker.cash_flows((state["checked"] if state else now) - 86_400)
        seen = set(state["seen"]) if state else set(flows)
        fresh = {key: amount for key, amount in flows.items() if key not in seen}
        if fresh or state is None or now - state["checked"] > 3600:
            self.store.set("cash_flows", {"checked": now, "seen": sorted(seen | set(fresh))})
        return sum(fresh.values())

    def refresh_suspensions(self) -> None:
        """Bench a strategy whose real results contradict what it learned."""
        for market in self.config.markets:
            for name in market.strategies:
                model = self.brain.model(market.symbol, name)
                r = self.store.recent_r(market.symbol, name, model.created if model else 0, 50)
                key, bad = (market.symbol, name), is_failing(r)
                if bad and key not in self.brain.suspended:
                    self.brain.suspended.add(key)
                    self._notify(f"Suspended {name} on {market.symbol} until it re-qualifies")
                elif not bad:
                    self.brain.suspended.discard(key)

    # --- open positions ---
    def _manage(self, positions: list[Position], account: Account, now: float) -> None:
        if not positions:
            return
        reason = ""
        if self.guard.halted:
            reason = "halted"
        elif self.guard.daily_loss_hit(account):
            reason = "daily loss limit"
        elif self.config.risk.close_before_weekend and weekend_near(now):
            reason = "weekend"
        expiry = {row["ticket"]: row["expires"] for row in self.store.orders("open")}
        for position in positions:
            expires = expiry.get(position.ticket)
            why = reason or ("held too long" if expires and now >= expires else "")
            if why and self._quote(position.symbol, now, _CLOSE_QUOTE_AGE):
                self.executor.close(position, why)

    def _quote(self, symbol: str, now: float, max_age: float) -> Tick | None:
        tick = self.broker.tick(symbol)
        return tick if tick is not None and abs(now - tick.time) <= max_age else None

    # --- new positions ---
    def _consider(self, market: MarketConfig, account: Account, now: float) -> None:
        bars = self.broker.bars(market.symbol, market.timeframe, CONTEXT_BARS)
        if len(bars) == 0 or self._last_bar.get(market.symbol) == int(bars.time[-1]):
            return
        bar_time, seconds = int(bars.time[-1]), TIMEFRAMES[market.timeframe]
        if now - (bar_time + seconds) > seconds * 0.1:
            self._last_bar[market.symbol] = bar_time  # too late to act on this bar
            if not weekend_near(now) and now - (bar_time + seconds) > seconds:
                self._notify(f"{market.symbol}: no fresh data although the market should be open")
            return
        tick = self._quote(market.symbol, now, _QUOTE_AGE)
        if tick is None:
            return  # same bar, retried on the next step
        self._last_bar[market.symbol] = bar_time
        self._settle(market, bars)
        if self._mind:
            self._think(self._mind, market, bars, tick, account, now)
            return
        result = self._decide(market, bars, tick, account, now)
        self._observer(market, bars, result)

    def _remember(self, market: MarketConfig, decision: Decision, tick: Tick, now: float) -> None:
        """Write down what every advisor said before anybody knows how it ends."""
        signal = decision.considered
        if signal is None or not decision.opinions:
            return
        price = tick.ask if signal.side > 0 else tick.bid
        bet = Bet(
            side=signal.side,
            price=price,
            stop=price - signal.side * signal.stop_distance,
            target=price + signal.side * signal.target_distance,
            opened=now,
            expires=now + signal.max_hold_bars * TIMEFRAMES[market.timeframe],
        )
        self.store.log_opinions(market.symbol, signal.strategy, bet, decision.opinions)

    def _settle(self, market: MarketConfig, bars: Bars) -> None:
        """See how earlier opinions turned out, also about trades that were cancelled."""
        is_new = False
        for id, bet in self.store.open_opinions(market.symbol):
            r = outcome(bet, bars, TIMEFRAMES[market.timeframe])
            if r is not None:
                self.store.settle_opinion(id, r)
                is_new = True
        if is_new:
            self.refresh_voices()

    def refresh_voices(self) -> None:
        records = [judge(voice, results) for voice, results in self.store.voices().items()]
        self.brain.muted = {record.voice for record in records if record.muted}

    # --- decisions of the AI ---
    def _think(
        self,
        mind: Mind,
        market: MarketConfig,
        bars: Bars,
        tick: Tick,
        account: Account,
        now: float,
    ) -> None:
        """Hand all evidence to the AI. Its answer comes back in a later step."""
        symbol, positions = market.symbol, self.broker.positions()
        held = next((p for p in positions if p.symbol == symbol), None)
        against = [] if held else blocks(self.guard, self.broker, self.store, symbol)
        if against:
            self._note(market, bars, now, "blocked", against)
            return
        if mind.is_thinking(symbol):
            return
        larger = self.broker.bars(symbol, _LARGER[market.timeframe], CONTEXT_BARS)
        spec = self.broker.spec(symbol)
        facts = {
            **gather(self.brain, market, bars, larger, tick, spec, now),
            "open_position": _describe(held, now) if held else None,
            "account": {
                "equity": account.equity,
                "currency": account.currency,
                "open_positions": [
                    f"{'buy' if p.side > 0 else 'sell'} {p.symbol}" for p in positions
                ],
                "opened_by_owner": [
                    {"symbol": p.symbol, "lots": p.volume, **_describe(p, now)}
                    for p in self.broker.foreign()
                ],
                "result_today_pct": self.guard.result_today(account),
            },
            "experience": {
                "record": record(self.store),
                "lessons": recall(self.store, symbol, STRATEGY),
            },
        }
        self._asked[symbol] = (market, bars)
        mind.ask(symbol, facts)

    def _note(
        self, market: MarketConfig, bars: Bars, now: float, result: str, reasons: list[str]
    ) -> None:
        self.store.log_decision(now, market.symbol, result, reasons)
        self._observer(market, bars, result)

    def _follow(self, answer: Answer, now: float) -> None:
        """Carry out what the AI decided, or write down why not."""
        market, bars = self._asked.pop(answer.symbol)
        verdict = answer.verdict
        if verdict is None:
            if not self._is_mind_silent:
                self._notify(f"The AI cannot decide right now, so nothing opens: {answer.problem}")
            self._is_mind_silent = True
            self._note(market, bars, now, "no trade", [f"{STRATEGY}: {answer.problem}"])
            return
        self._is_mind_silent = False
        reasons = [f"{STRATEGY}: {verdict.action}. {verdict.reason[:600]}"]
        held = next((p for p in self.broker.positions() if p.symbol == answer.symbol), None)
        if verdict.action == "wait" or (verdict.action == "close") != bool(held):
            self._note(market, bars, now, "holding" if held else "no trade", reasons)
            return
        seconds = TIMEFRAMES[market.timeframe]
        tick = self._quote(answer.symbol, now, _QUOTE_AGE)
        if tick is None or now - (int(bars.time[-1]) + seconds) > seconds * _OLDEST_THOUGHT:
            self._note(market, bars, now, "no trade", [*reasons, "the answer came too late"])
            return
        may = mandate(self.config, self.store).may
        if held:
            if may == "act":
                self.executor.close(held, "the AI sees no reason for it any more")
            self._note(market, bars, now, "closed" if may == "act" else "holding", reasons)
            return
        side = 1 if verdict.action == "buy" else -1
        want = Intent(
            answer.symbol, side, verdict.stop, verdict.target, verdict.share, verdict.reason
        )
        result = self._open(want, market, bars, tick, reasons, may)
        self._note(market, bars, now, result, reasons)

    def _open(
        self,
        want: Intent,
        market: MarketConfig,
        bars: Bars,
        tick: Tick,
        reasons: list[str],
        may: str,
    ) -> str:
        now, spec = self.broker.now(), self.broker.spec(want.symbol)
        signal = to_signal(want, tick, spec, self.config.brain.max_spread_to_stop)
        if isinstance(signal, str):
            reasons.append(signal)
            return "no trade"
        decision = self.brain.advise(signal, reasons, now, bars)
        if decision.signal is None:
            return "no trade"
        size = size_position(
            spec,
            self.broker.account().equity,
            signal.stop_distance,
            min(max(want.share, LEAST_SHARE), 1.0) * decision.multiplier,
            self.config.risk,
            self.config.costs.commission_per_lot,
        )
        if size.volume <= 0:
            reasons.append(size.reason)
            return "no trade"
        if may == "look":
            reasons.append("it may only look")
            return "no trade"
        if may == "ask":
            self.store.set(f"proposal:{want.symbol}", {**want._asdict(), "time": now})
            reasons.append("waits for your yes")
            return "proposed"

        def against() -> list[str]:
            return blocks(self.guard, self.broker, self.store, want.symbol)

        return self.executor.open(signal, size, tick, spec, int(bars.time[-1]), None, against)

    # --- decisions of the strategies ---
    def _decide(
        self, market: MarketConfig, bars: Bars, tick: Tick, account: Account, now: float
    ) -> str:
        positions = self.broker.positions()
        if any(p.symbol == market.symbol for p in positions):
            return "holding"
        spec = self.broker.spec(market.symbol)

        def reasons_against() -> list[str]:
            return blocks(self.guard, self.broker, self.store, market.symbol)

        if against := reasons_against():
            self.store.log_decision(now, market.symbol, "blocked", against)
            return "blocked"
        decision = self.brain.decide(market, bars, tick, spec, now)
        self._remember(market, decision, tick, now)
        if decision.signal is None:
            self.store.log_decision(now, market.symbol, "no trade", decision.reasons)
            return "no trade"
        size = size_position(
            spec,
            account.equity,
            decision.signal.stop_distance,
            decision.multiplier,
            self.config.risk,
            self.config.costs.commission_per_lot,
        )
        if size.volume <= 0:
            reasons = [*decision.reasons, size.reason]
            self.store.log_decision(now, market.symbol, "no trade", reasons)
            return "no trade"
        expires = now + decision.signal.max_hold_bars * TIMEFRAMES[market.timeframe]
        result = self.executor.open(
            decision.signal, size, tick, spec, int(bars.time[-1]), expires, reasons_against
        )
        self.store.log_decision(now, market.symbol, result, decision.reasons)
        return result


def _describe(position: Position, now: float) -> dict[str, object]:
    return {
        "side": "buy" if position.side > 0 else "sell",
        "entry": position.open_price,
        "stop": position.sl or None,
        "target": position.tp or None,
        "result": position.profit,
        "opened_hours_ago": round((now - position.open_time) / 3600, 1),
    }
