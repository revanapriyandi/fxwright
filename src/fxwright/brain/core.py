"""The brain: what was learned, and the filters between a proposal and a trade.

With an AI in the lead (mind.py) the strategies are its evidence. Otherwise they decide here.

Order: evidence -> pattern -> regime -> cost -> meta filter -> conflicts -> advisors.
Every stage can only reject or shrink, never enlarge.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, NamedTuple, Protocol

from fxwright.brain.experience import Opinion
from fxwright.brain.forecast import AIForecast, Forecaster
from fxwright.brain.market_state import CONTEXT_BARS, features, regime
from fxwright.brain.meta import MetaFilter
from fxwright.brain.strategies import Strategy, get_strategy
from fxwright.config import Config, MarketConfig
from fxwright.data.context import ContextTable, empty_table
from fxwright.domain import TIMEFRAMES, Bars, Decision, Signal, SymbolSpec, Tick


@dataclass(frozen=True, slots=True)
class StrategyModel:
    """What was learned about one strategy on one symbol, including why it passed or failed."""

    symbol: str
    strategy: str
    timeframe: str
    params: dict[str, float]
    qualified: bool
    created: float
    meta: dict[str, Any] | None = None
    artifact: str | None = None  # a trained forecaster, when the strategy has one
    stats: dict[str, float] = field(default_factory=dict)
    reasons: list[str] = field(default_factory=list)
    oos: list[list[float]] = field(default_factory=list)  # [time, R] of every unseen-data trade
    identity: str = ""  # of the prices, settings and code it came from


class Candidate(NamedTuple):
    signal: Signal
    features: list[float]


class Advice(NamedTuple):
    multiplier: float
    reason: str


class Advisor(Protocol):
    voice: str
    is_ai: bool  # may lose its say when its doubts turn out wrong; a safety rule never does

    def review(self, signal: Signal, now: float, bars: Bars) -> Advice: ...


def propose(
    strategy: Strategy,
    market: MarketConfig,
    bars: Bars,
    tick: Tick,
    spec: SymbolSpec,
    now: float,
    max_spread_to_stop: float,
) -> tuple[Candidate | None, str]:
    """One strategy's raw proposal. Shared by learning and live trading."""
    name = strategy.name
    if len(bars) < CONTEXT_BARS:
        return None, f"{name}: not enough history"
    seconds = TIMEFRAMES[market.timeframe]
    if seconds > strategy.longest_bar:
        return None, f"{name}: cannot work on {market.timeframe} bars"
    if now - (int(bars.time[-1]) + seconds) > seconds * 0.1:
        return None, f"{name}: last bar is stale"
    setup = strategy.setup(bars)
    if setup is None:
        return None, f"{name}: no pattern"
    state = regime(bars)
    if state not in strategy.regimes:
        return None, f"{name}: market is in {state}"
    if min(setup.stop_distance, setup.target_distance) <= spec.min_stop_distance + tick.spread:
        return None, f"{name}: stop or target too close"
    if tick.spread > max_spread_to_stop * setup.stop_distance:
        return None, f"{name}: spread eats {tick.spread / setup.stop_distance:.0%} of the stop"
    signal = Signal(
        strategy=name,
        symbol=market.symbol,
        side=setup.side,
        stop_distance=setup.stop_distance,
        target_distance=setup.target_distance,
        max_hold_bars=strategy.max_hold_bars,
    )
    direction = "buy" if setup.side > 0 else "sell"
    return (
        Candidate(signal, features(bars, setup.side, setup.stop_distance)),
        f"{name}: {direction}, {state}",
    )


class Brain:
    def __init__(
        self, config: Config, advisors: list[Advisor] | None = None, needs_proof: bool = True
    ) -> None:
        """`needs_proof`: strategies without evidence do not trade, not even in a demo account.
        Only a test on the past lets them, to see what they would have done."""
        self._config = config
        self.needs_proof = needs_proof
        self._advisors = advisors or []
        self._models: dict[tuple[str, str], StrategyModel] = {}
        self._forecasters: dict[str, Forecaster] = {}
        self.context: ContextTable = empty_table()
        self.suspended: set[tuple[str, str]] = set()
        self.muted: set[str] = set()  # AI voices whose doubts were wrong too often
        self.earned: set[str] = set()  # and those whose doubts were right

    def load(self, models: list[StrategyModel]) -> None:
        self._models = {(m.symbol, m.strategy): m for m in models}
        loaded = {m.symbol: Forecaster.load(m.artifact) for m in models if m.artifact}
        self._forecasters = {symbol: f for symbol, f in loaded.items() if f is not None}

    def strategy(self, market: MarketConfig, name: str) -> Strategy:
        """The strategy as currently learned, or with its first parameters before that."""
        cls = get_strategy(name)
        if cls is AIForecast:
            return AIForecast({}, self._forecasters.get(market.symbol), self.context)
        model = self._models.get((market.symbol, name))
        return cls(model.params if model else cls.combinations()[0])

    def model(self, symbol: str, strategy: str) -> StrategyModel | None:
        return self._models.get((symbol, strategy))

    def _proposal(
        self,
        name: str,
        market: MarketConfig,
        bars: Bars,
        tick: Tick,
        spec: SymbolSpec,
        now: float,
    ) -> tuple[Signal | None, list[str]]:
        candidate, reason = propose(
            self.strategy(market, name),
            market,
            bars,
            tick,
            spec,
            now,
            self._config.brain.max_spread_to_stop,
        )
        model = self.model(market.symbol, name)
        if candidate is None or not model or not model.meta:
            return candidate.signal if candidate else None, [reason]
        meta = MetaFilter(**model.meta)
        chance = meta.probability(candidate.features)
        said = [reason, f"{name}: win chance {chance:.0%}, break-even {meta.threshold:.0%}"]
        return candidate.signal if chance >= meta.threshold else None, said

    def proposals(
        self, market: MarketConfig, bars: Bars, tick: Tick, spec: SymbolSpec, now: float
    ) -> list[Signal]:
        """What every strategy would do now, proven or not."""
        found = [
            self._proposal(name, market, bars, tick, spec, now)[0] for name in market.strategies
        ]
        return [signal for signal in found if signal]

    def decide(
        self, market: MarketConfig, bars: Bars, tick: Tick, spec: SymbolSpec, now: float
    ) -> Decision:
        reasons: list[str] = []
        accepted: list[tuple[float, Signal]] = []
        for name in market.strategies:
            model = self.model(market.symbol, name)
            signal, said = self._proposal(name, market, bars, tick, spec, now)
            if self.needs_proof and (model is None or not model.qualified):
                reasons.append(f"{name}: edge not proven, only written down")
                continue
            if self.needs_proof and (market.symbol, name) in self.suspended:
                reasons.append(f"{name}: suspended after poor live results")
                continue
            reasons += said
            if signal:
                accepted.append((model.stats.get("mean_r", 0.0) if model else 0.0, signal))

        if not accepted:
            return Decision(None, reasons=reasons)
        if len({signal.side for _, signal in accepted}) > 1:
            return Decision(None, reasons=[*reasons, "strategies disagree"])
        signal = max(accepted, key=lambda item: item[0])[1]

        return self.advise(signal, reasons, now, bars)

    def advise(self, signal: Signal, reasons: list[str], now: float, bars: Bars) -> Decision:
        multiplier = 1.0
        opinions: list[Opinion] = []
        for advisor in self._advisors:
            advice = advisor.review(signal, now, bars)
            said = min(max(advice.multiplier, 0.0), 1.0)
            opinions.append(Opinion(advisor.voice, said, advice.reason))
            if said < 1 and advisor.is_ai and advisor.voice in self.muted:
                reasons.append(f"{advice.reason} (not counted, its doubts were wrong too often)")
                continue
            multiplier *= said
            reasons.append(advice.reason)
            if multiplier == 0:
                return Decision(None, 0.0, reasons, signal, opinions)
        return Decision(signal, multiplier, reasons, signal, opinions)
