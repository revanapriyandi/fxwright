"""One trading step. The same class drives the backtest, demo and live modes."""

from __future__ import annotations

import logging
from collections.abc import Callable
from typing import Any

from fxwright.brain.briefing import gather
from fxwright.brain.core import Brain
from fxwright.brain.experience import Bet, Opinion, is_failing, judge, outcome, touched
from fxwright.brain.market_state import CONTEXT_BARS
from fxwright.brain.mind import Answer, Mind
from fxwright.brain.news_plan import fresh_release, supporters
from fxwright.brain.talk import for_decision
from fxwright.brokers.base import Broker
from fxwright.config import Config, MarketConfig
from fxwright.domain import (
    TIMEFRAMES,
    Account,
    Bars,
    Decision,
    FatalError,
    Position,
    Signal,
    Tick,
)
from fxwright.duty import Duty
from fxwright.execution import Executor, Notify, blocks, size_for
from fxwright.guesses import Guesses
from fxwright.intent import (
    LEAST_SHARE,
    STRATEGY,
    Intent,
    mandate,
    record,
    spread_problem,
    to_signal,
)
from fxwright.lessons import recall
from fxwright.risk import RiskGuard, weekend_near
from fxwright.store import Store
from fxwright.team import HOLD_BARS, STRATEGY_VIEW, Team, settle_by_bars, settle_by_price
from fxwright.watch import Watch

log = logging.getLogger(__name__)
Observer = Callable[[MarketConfig, Bars, str], None]

_QUOTE_AGE = 60  # seconds; an older quote is not good enough to open a position
_CLOSE_QUOTE_AGE = 300
_LARGER = {"M5": "H1", "M15": "H1", "M30": "H4", "H1": "H4", "H4": "D1", "D1": "D1"}
DECIDE_NOW = "decide_now"  # the owner wants an answer at once
_SOONEST = 60  # seconds between two looks that a price level or news asked for
_WHY = {
    "bar": "a bar has just closed",
    "asked": "the owner wants to know now",
    "owner": "the owner has just opened, changed or closed a position by hand",
    "jump": "the price moved unusually far",
    "level": "the price reached a level that you named",
    "news": "news that matters just came in",
    "look": "a regular look between two bars",
}
_GUARD = {"id": "guard", "name": "Risk guard", "role": "guard"}
_LATE = 0.5  # of a bar; a later answer is about another market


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
        self._asked: dict[str, tuple[MarketConfig, Bars, float]] = {}
        self._is_mind_silent = False
        # The owner sees a first decision right after the start, not only when a bar has closed.
        self._due = {m.symbol: "asked" for m in config.markets} if mind else {}
        self._looked: dict[str, float] = {}
        self._wake: dict[str, tuple[float, float]] = {}  # prices below and above
        self.duty = Duty(config, broker, self.guard, mind) if mind else None
        self._news: set[str] = set()  # markets with news that matters
        self.team = Team(config, store, brain, notify)
        self.watch = Watch(config, broker, store, self.guard, self.executor, notify)
        self._guesses = (
            Guesses(config, broker, store, mind, self.team, self._facts)
            if mind and config.team.guess_elsewhere
            else None
        )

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
        self.watch.money(flows, account)
        if self.executor.reconcile():
            self.refresh_suspensions()
            self.team.judge_lead(now)

        positions = self.broker.positions()
        self._owner_traded(self.watch.owner(self._closing(account, now)))
        self._manage(positions, account, now)
        if self._mind and self.store.get(DECIDE_NOW):
            self.store.delete(DECIDE_NOW)
            self._due = {m.symbol: "asked" for m in self.config.markets}
        for answer in self._mind.answers() if self._mind else ():
            self._follow(answer, now)
        for market in self.config.markets:
            if self.brain.needs_proof:
                self._watch_views(market.symbol, now)
            self._consider(market, account, now)
        if self.duty:
            self.duty.tell(account, self._wake, self._looked)
        if self._guesses:
            self._guesses.step(account, now)
        return account

    def _owner_traded(self, done: list[tuple[str, str]]) -> None:
        """What the owner does by hand changes the risk of all: the team looks again at once."""
        if self._mind is None:
            return
        for symbol, text in done:
            self._mind.live.tell(symbol, _GUARD, text)
        if done:
            self._due |= {
                m.symbol: "owner" for m in self.config.markets if m.symbol not in self._due
            }

    @property
    def is_waiting(self) -> bool:
        """An answer is on its way, and should not lie around when it comes."""
        return self._mind is not None and self._mind.is_busy

    def news_for(self, symbol: str) -> None:
        """Called by the thread that reads the news. The next step takes it from there."""
        self._news.add(symbol)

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
    def _closing(self, account: Account, now: float) -> str:
        """Why everything has to be closed right now, or nothing."""
        if self.guard.halted:
            return "halted"
        if self.guard.daily_loss_hit(account):
            return "daily loss limit"
        if self.config.risk.close_before_weekend and weekend_near(now):
            return "weekend"
        return ""

    def _manage(self, positions: list[Position], account: Account, now: float) -> None:
        if not positions:
            return
        reason = self._closing(account, now)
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
        if len(bars) == 0:
            return
        if self._last_bar.get(market.symbol) == int(bars.time[-1]):
            self._look_out(market, bars, account, now)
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
        if self.brain.needs_proof:
            self._write_proposals(market, bars, tick, now)
        if self._mind:
            self._think(self._mind, market, bars, tick, account, now)
            if not self.team.is_benched:
                return
        result = self._decide(market, bars, tick, now)
        self._observer(market, bars, result)

    def _look_out(self, market: MarketConfig, bars: Bars, account: Account, now: float) -> None:
        """Between two bars: when the owner asks, after a jump, and once in a while."""
        symbol, tick = market.symbol, self._quote(market.symbol, now, _QUOTE_AGE)
        has_jumped = self.watch.has_jumped(bars, tick, symbol)
        if self._mind is None or tick is None or self._mind.is_thinking(symbol):
            return
        is_held = any(p.symbol == symbol for p in self.broker.positions())
        pause = self.config.team.look_minutes * 60
        why = ""
        if symbol in self._due:
            why = self._due[symbol]
        elif has_jumped and is_held:
            why = "jump"
        elif self._is_woken(symbol, tick, now):
            why = "level"
        elif symbol in self._news and now - self._looked.get(symbol, 0) >= _SOONEST:
            why = "news"
        elif pause and now - self._looked.get(symbol, now) >= pause and not weekend_near(now):
            # Routine is not worth the limit of a reserve, which may be the last one.
            why = "" if self._mind.is_on_reserve else "look"
        if why:
            self._think(self._mind, market, bars, tick, account, now, why)

    def _is_woken(self, symbol: str, tick: Tick, now: float) -> bool:
        below, above = self._wake.get(symbol, (0, 0))
        has_come = tick.bid <= below or (above > 0 and tick.bid >= above)
        return has_come and now - self._looked.get(symbol, 0) >= _SOONEST

    def _levels(self, answer: Answer, tick: Tick | None) -> tuple[float, float]:
        """The prices the AI waits for. One that has been reached already means nothing."""
        if answer.verdict is None or tick is None:
            return 0, 0
        below, above = answer.verdict.wake_below, answer.verdict.wake_above
        return below if 0 < below < tick.bid else 0, above if above > tick.bid else 0

    def _remember(self, market: MarketConfig, decision: Decision, tick: Tick, now: float) -> None:
        """Write down what every advisor said before anybody knows how it ends."""
        signal = decision.considered
        if signal is None or not decision.opinions:
            return
        bet = _bet(signal, market, tick, now)
        self.store.log_opinions(market.symbol, signal.strategy, bet, decision.opinions)

    def _write_proposals(self, market: MarketConfig, bars: Bars, tick: Tick, now: float) -> None:
        """Strategies gather a record from now on without risking anything."""
        spec = self.broker.spec(market.symbol)
        for signal in self.brain.proposals(market, bars, tick, spec, now):
            word = "buy" if signal.side > 0 else "sell"
            name = f"{STRATEGY_VIEW}{signal.strategy}"
            self.store.log_view(0, name, market.symbol, word, _bet(signal, market, tick, now))

    def _watch_views(self, symbol: str, now: float) -> None:
        """Opinions are decided like views, the moment the price gets there."""
        tick = self._quote(symbol, now, _QUOTE_AGE)
        if tick is None:
            return
        settle_by_price(self.store, symbol, tick, now)
        is_new = False
        for id, bet in self.store.open_opinions(symbol):
            if (r := touched(bet, tick)) is not None:
                self.store.settle_opinion(id, r)
                is_new = True
        if is_new:
            self.refresh_voices()

    def _settle(self, market: MarketConfig, bars: Bars) -> None:
        """See how earlier opinions turned out, also about trades that were cancelled."""
        is_new = False
        for id, bet in self.store.open_opinions(market.symbol):
            r = outcome(bet, bars, TIMEFRAMES[market.timeframe])
            if r is not None:
                self.store.settle_opinion(id, r)
                is_new = True
        settle_by_bars(self.store, market.symbol, bars, TIMEFRAMES[market.timeframe])
        if self._mind:
            self.team.judge_lead(self.broker.now())
        if is_new:
            self.refresh_voices()

    def refresh_voices(self) -> None:
        records = [judge(voice, results) for voice, results in self.store.voices().items()]
        self.brain.muted = {record.voice for record in records if record.muted}
        self.brain.earned = {record.voice for record in records if record.earned}

    # --- decisions of the AI ---
    def _think(
        self,
        mind: Mind,
        market: MarketConfig,
        bars: Bars,
        tick: Tick,
        account: Account,
        now: float,
        why: str = "bar",
    ) -> None:
        """Hand all evidence to the AI. Its answer comes back in a later step."""
        symbol = market.symbol
        self._due.pop(symbol, None)
        self._wake.pop(symbol, None)
        self._news.discard(symbol)
        self._looked[symbol] = now
        is_held = any(p.symbol == symbol for p in self.broker.positions())
        against = [] if is_held else blocks(self.guard, self.broker, self.store, symbol)
        if against:
            self._note(market, bars, now, "blocked", against)
            mind.live.begin(symbol, why, [])
            mind.live.step(symbol, "guard", "failed", "; ".join(against))
            mind.live.end(symbol, "blocked")
            return
        if mind.is_thinking(symbol):
            return
        self._asked[symbol] = (market, bars, now)
        mind.ask(symbol, self._facts(market, bars, tick, account, now, why), why)

    def _facts(
        self,
        market: MarketConfig,
        bars: Bars,
        tick: Tick,
        account: Account,
        now: float,
        why: str = "look",
    ) -> dict[str, Any]:
        symbol, positions = market.symbol, self.broker.positions()
        held = next((p for p in positions if p.symbol == symbol), None)
        larger = self.broker.bars(symbol, _LARGER[market.timeframe], CONTEXT_BARS)
        spec = self.broker.spec(symbol)
        facts: dict[str, Any] = {
            "woken_by": _WHY[why],
            **gather(self.brain, market, bars, larger, tick, spec, now, self._inner(market)),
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
                "chances": self.team.chances(),
                "leans": self.team.leans(),
                "lessons": recall(self.store, symbol, STRATEGY),
            },
        }
        if said := for_decision(self.store, symbol):
            facts["owner_says"] = said
        return facts

    def _inner(self, market: MarketConfig) -> Bars | None:
        """Shorter bars, enough to cover the one that is still running."""
        seconds = TIMEFRAMES[market.timeframe]
        length = "M15" if seconds > 3600 else "M5"
        if seconds <= TIMEFRAMES[length]:
            return None
        try:
            return self.broker.bars(market.symbol, length, seconds // TIMEFRAMES[length])
        except FatalError:
            return None  # the prices of a test come in one length only

    def _note(
        self, market: MarketConfig, bars: Bars, now: float, result: str, reasons: list[str]
    ) -> None:
        self.store.log_decision(now, market.symbol, result, reasons)
        self._observer(market, bars, result)

    def _follow(self, answer: Answer, now: float) -> None:
        """Carry out what the AI decided, or write down why not."""
        market, bars, asked = self._asked.pop(answer.symbol)
        held = next((p for p in self.broker.positions() if p.symbol == answer.symbol), None)
        tick = self._quote(answer.symbol, now, _QUOTE_AGE)
        verdict, is_late = answer.verdict, now - asked > TIMEFRAMES[market.timeframe] * _LATE
        if verdict is None:
            reasons = [f"{STRATEGY}: {answer.problem}"]
            result = self._without_ai(answer, held, reasons, now)
        else:
            self._is_mind_silent = False
            reasons = [f"{STRATEGY}: {verdict.action}. {verdict.reason[:600]}"]
            result = self._carry_out(answer, market, bars, None if is_late else tick, held, reasons)
        self._note(market, bars, now, result, reasons)
        self.team.write_down(answer, tick, now, result, reasons, held)
        self._wake[answer.symbol] = self._levels(answer, tick)
        self._show(answer, tick, result, reasons)

    def _show(self, answer: Answer, tick: Tick | None, result: str, reasons: list[str]) -> None:
        """The part made of code and the result, for the owner who watches."""
        if self._mind is None:
            return
        symbol, live, checks = answer.symbol, self._mind.live, "; ".join(reasons[1:])
        is_done, lots = result in ("opened", "closed"), None
        if checks or is_done:
            live.step(symbol, "guard", "done" if is_done else "failed", checks or "Within limits.")
        if is_done:
            row = next(iter(self.store.orders("open", "closed")[::-1]), None)
            lots = row["volume"] if row and result == "opened" else None
            size = f" {lots:g} lot" if lots else ""
            live.step(symbol, "executor", "done", f"{symbol} {result}{size}")
        plan = None
        if answer.verdict and tick:
            price = tick.bid if answer.verdict.action == "sell" else tick.ask
            keys = {"action", "stop", "target"}
            plan = {**answer.verdict.model_dump(include=keys), "price": price, "lots": lots}
        live.end(symbol, result, self._wake.get(symbol, (0, 0)), plan)

    def _without_ai(
        self, answer: Answer, held: Position | None, reasons: list[str], now: float
    ) -> str:
        """No AI answered. Nothing opens; a position whose reason is gone is closed by code."""
        if not self._is_mind_silent:
            text = f"The AI cannot decide right now, so nothing opens: {answer.problem}"
            self._notify(text)
            did = "Nothing opens. Stops, targets and loss limits go on working without it."
            self.store.log_incident(now, "ai", answer.symbol, answer.problem, did)
        self._is_mind_silent = True
        if held is None:
            return "no trade"
        model = answer.known.get("trained_model")
        own, other = ("buy", "sell") if held.side > 0 else ("sell", "buy")
        if not model:
            return "holding"
        need = model["chance_needed"]
        if model[f"chance_{own}_wins"] < need <= model[f"chance_{other}_wins"]:
            reasons.append("the trained model now points the other way")
            self.executor.close(held, reasons[-1])
            return "closed"
        return "holding"

    def _carry_out(
        self,
        answer: Answer,
        market: MarketConfig,
        bars: Bars,
        tick: Tick | None,
        held: Position | None,
        reasons: list[str],
    ) -> str:
        verdict = answer.verdict
        assert verdict is not None  # noqa: S101 - asked before
        if verdict.action == "wait" or (verdict.action == "close") != bool(held):
            return "holding" if held else "no trade"
        if tick is None:
            reasons.append("the answer came too late")
            return "holding" if held else "no trade"
        may = mandate(self.config).may
        if held:
            if may == "act":
                self.executor.close(held, "the AI sees no reason for it any more")
            return "closed" if may == "act" else "holding"
        if self.team.is_benched:
            reasons.append("the AI only thinks along until its views are good again")
            return "no trade"
        side = 1 if verdict.action == "buy" else -1
        release = fresh_release(answer.known)
        if release and not supporters(answer.known, side):
            reasons.append(
                f"news: {release} alone is no reason, neither the model nor a strategy agrees"
            )
            return "no trade"
        share = verdict.share * self.team.share
        want = Intent(
            *(answer.symbol, side, verdict.stop, verdict.target, share),
            *(verdict.reason, verdict.chance, self.team.lead_record(answer)),
        )
        return self._open(want, market, bars, tick, reasons, may, self.team.second_opinions(answer))

    def _open(
        self,
        want: Intent,
        market: MarketConfig,
        bars: Bars,
        tick: Tick,
        reasons: list[str],
        may: str,
        others: list[tuple[Opinion, bool]],
    ) -> str:
        now, spec = self.broker.now(), self.broker.spec(want.symbol)
        signal = to_signal(want, tick, spec, self.config.brain.max_spread_to_stop)
        if isinstance(signal, str):
            reasons.append(signal)
            return "no trade"
        if wide := spread_problem(bars, tick, signal.stop_distance):
            reasons.append(wide)
            return "no trade"
        decision = self.brain.advise(signal, reasons, now, bars)
        multiplier = decision.multiplier if decision.signal else 0.0
        for opinion, counts in others:
            reasons.append(opinion.reason + ("" if counts else " (not counted)"))
            multiplier *= opinion.multiplier if counts else 1.0
        said = [*decision.opinions, *(opinion for opinion, _ in others)]
        self._remember(market, Decision(None, considered=signal, opinions=said), tick, now)
        value, how = self.team.worth(want.chance, signal, spec, want.record)
        reasons.append(how)
        if multiplier == 0 or value <= 0:
            return "no trade"
        share = min(max(want.share, LEAST_SHARE), 1.0) * multiplier
        size = size_for(self.config, self.broker, self.guard, signal, share, tick.ask)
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
    def _decide(self, market: MarketConfig, bars: Bars, tick: Tick, now: float) -> str:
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
        if wide := spread_problem(bars, tick, decision.signal.stop_distance):
            self.store.log_decision(now, market.symbol, "no trade", [*decision.reasons, wide])
            return "no trade"
        size = size_for(
            self.config, self.broker, self.guard, decision.signal, decision.multiplier, tick.ask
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


def _bet(signal: Signal, market: MarketConfig, tick: Tick, now: float) -> Bet:
    price = tick.ask if signal.side > 0 else tick.bid
    return Bet(
        side=signal.side,
        price=price,
        stop=price - signal.side * signal.stop_distance,
        target=price + signal.side * (signal.target_distance or 100 * signal.stop_distance),
        opened=now,
        expires=now + (signal.max_hold_bars or HOLD_BARS) * TIMEFRAMES[market.timeframe],
    )


def _describe(position: Position, now: float) -> dict[str, object]:
    return {
        "side": "buy" if position.side > 0 else "sell",
        "entry": position.open_price,
        "stop": position.sl or None,
        "target": position.tp or None,
        "result": position.profit,
        "opened_hours_ago": round((now - position.open_time) / 3600, 1),
    }
