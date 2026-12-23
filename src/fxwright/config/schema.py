"""Configure once, up front. Misspelled keys are rejected instead of silently ignored."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from fxwright.domain import TIMEFRAMES


def _known_zone(value: str) -> str:
    try:
        ZoneInfo(value)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise ValueError(f"unknown time zone '{value}', use a name like Asia/Jakarta") from exc
    return value


TimeZone = Annotated[str, AfterValidator(_known_zone)]


AIProvider = Literal[
    "claude",
    "codex",
    "openrouter",
    "openai",
    "gemini",
    "deepseek",
    "xai",
    "mistral",
    "groq",
    "ollama",
    "custom",
]
CLAUDE_MODEL = "claude-opus-5-6"


class _Section(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class BrokerConfig(_Section):
    type: str = "mt5"
    terminal_path: str | None = None
    server: str | None = None
    # MT5 timestamps are in server time, not UTC. Many brokers run on "New York + 7".
    server_timezone: TimeZone = "America/New_York"
    server_offset_hours: float = 7.0
    magic: int = Field(default=770077, gt=0)
    deviation_points: int = Field(default=20, ge=0)
    practice_balance: float = Field(default=1000, gt=0)  # only for `type: practice`


class MarketConfig(_Section):
    symbol: str
    timeframe: str = "H1"
    strategies: list[str] = Field(min_length=1)

    @field_validator("timeframe")
    @classmethod
    def _timeframe(cls, value: str) -> str:
        if value not in TIMEFRAMES:
            raise ValueError(f"timeframe must be one of {', '.join(TIMEFRAMES)}")
        return value


class RiskConfig(_Section):
    """Numbers are tunable within bounds; the guards themselves have no off switch."""

    risk_per_trade_pct: float = Field(default=0.5, gt=0, le=5)
    # The minimum lot can force risk above target. Beyond this number: no trade.
    max_risk_per_trade_pct: float = Field(default=1.0, gt=0, le=5)
    max_daily_loss_pct: float = Field(default=3.0, gt=0, le=10)
    max_drawdown_pct: float = Field(default=15.0, gt=0, le=50)
    max_open_positions: int = Field(default=2, ge=1, le=20)
    max_trades_per_day: int = Field(default=6, ge=1, le=100)
    max_losses_per_day: int = Field(default=3, ge=1, le=50)
    # One market can go wrong while the others are fine: rest after a trade, stop after losses.
    market_pause_minutes: float = Field(default=60, ge=0, le=1440)
    max_losses_per_market: int = Field(default=2, ge=1, le=50)
    min_equity: float = Field(default=0.0, ge=0)
    max_margin_use_pct: float = Field(default=30.0, gt=0, le=80)
    # Worth of everything open, in times the equity. Margin alone does not limit this at brokers
    # with a high leverage, and a gap jumps over any stop.
    max_leverage: float = Field(default=10.0, ge=1, le=30)
    close_before_weekend: bool = True
    day_timezone: TimeZone = "UTC"

    @model_validator(mode="after")
    def _consistent(self) -> RiskConfig:
        if self.max_risk_per_trade_pct < self.risk_per_trade_pct:
            raise ValueError("max_risk_per_trade_pct must not be below risk_per_trade_pct")
        if self.max_daily_loss_pct < self.risk_per_trade_pct:
            raise ValueError("max_daily_loss_pct must not be below risk_per_trade_pct")
        return self


class CostConfig(_Section):
    """Simulation costs. Err on the expensive side."""

    commission_per_lot: float = Field(default=0.0, ge=0)  # round trip
    slippage_ticks: float = Field(default=3.0, ge=0)  # per side
    min_spread_ticks: float = Field(default=10.0, ge=0)  # MT5 history often records a spread of 0
    swap_per_lot_night: float = Field(default=0.0, ge=0)


# Majors and crosses that nearly every broker offers.
FOREX = [
    "EURUSD",
    "GBPUSD",
    "AUDUSD",
    "NZDUSD",
    "USDJPY",
    "USDCHF",
    "USDCAD",
    "EURJPY",
    "GBPJPY",
    "EURGBP",
    "AUDJPY",
    "EURCHF",
    "EURAUD",
    "CADJPY",
]


class LearningConfig(_Section):
    # The AI forecaster learns from these markets too, without trading them. One market has too few
    # trades to prove a small edge. Empty: only from the markets that are traded.
    learn_from: list[str] = Field(default=FOREX, max_length=40)
    history_years: float = Field(default=5, ge=0.5, le=20)
    # Off, because it did not help on two years of real prices. The agent and Jev always use them.
    use_indicators: bool = False
    # Every run is another chance to pass by luck, and studies found no gain from learning daily.
    relearn_hours: float = Field(default=168, ge=1, le=1440)
    folds: int = Field(default=6, ge=3, le=20)
    min_trades: int = Field(default=100, ge=30)
    min_confidence: float = Field(default=0.95, ge=0.8, lt=1)  # deflated Sharpe ratio
    max_loss_probability: float = Field(default=0.2, gt=0, le=0.5)  # cross-validated
    min_profit_factor: float = Field(default=1.1, ge=1)


class NewsConfig(_Section):
    enabled: bool = True
    # plan: news changes size and timing. avoid: no entries within the minutes below.
    style: Literal["plan", "avoid"] = "plan"
    url: str = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"
    minutes_before: int = Field(default=30, ge=0, le=1440)
    minutes_after: int = Field(default=30, ge=0, le=1440)
    on_error: Literal["block", "allow"] = "block"  # without a calendar, only for `avoid`


class TurmoilConfig(_Section):
    """Global stress gauge: above these VIX levels trade at half size, then not at all."""

    enabled: bool = True
    reduce_above_vix: float = Field(default=30, gt=0)
    stop_above_vix: float = Field(default=45, gt=0)


class AIConnection(_Section):
    """One way to a language model: a provider, one of the owner's accounts there, and a model."""

    provider: AIProvider
    model: str = ""
    account: int = Field(default=1, ge=1, le=9)  # which one, for owners with several
    url: str = ""  # only for "custom": a server in the format of OpenAI, such as LM Studio
    light: bool = False  # goes first for summaries and the like, to spare the others
    enabled: bool = True

    @property
    def id(self) -> str:
        return f"{self.provider}-{self.account}-{self.model}"

    @field_validator("url")
    @classmethod
    def _safe(cls, value: str) -> str:
        parts = urlsplit(value)
        is_here = parts.hostname in ("localhost", "127.0.0.1", "::1")
        if value and parts.scheme != "https" and not (parts.scheme == "http" and is_here):
            raise ValueError("use https, or http for a server on this computer")
        return value


class AIConfig(_Section):
    """The language models that decide, talk, summarize and explain.

    In the order of trust. When one runs into its limit, the next one takes over.
    """

    connections: list[AIConnection] = Field(default=[], max_length=12)

    @model_validator(mode="after")
    def _different(self) -> AIConfig:
        ids = [one.id for one in self.connections]
        if len(ids) != len(set(ids)):
            raise ValueError("the same model of the same account is listed twice")
        return self


class LLMConfig(_Section):
    """How long the AI may think, and what it reads."""

    # Only while the strategies lead: let the AI check their trades. It can shrink or cancel them.
    enabled: bool = False
    timeout_seconds: float = Field(default=90, gt=0, le=240)
    headline_feeds: list[str] = [
        "https://www.forexlive.com/feed/news",
        "https://www.investing.com/rss/news_1.rss",
        "https://www.cnbc.com/id/20910258/device/rss/rss.html",
        "https://www.marketpulse.com/feed/",
        "https://www.federalreserve.gov/feeds/press_all.xml",
        "https://www.ecb.europa.eu/rss/press.html",
        "https://www.bankofengland.co.uk/rss/news",
        "https://feeds.bbci.co.uk/news/world/rss.xml",
    ]


class JevConfig(_Section):
    """Fast checks right before a trade. Like every advisor, it can only shrink or cancel."""

    enabled: bool = False
    route: Literal["typesafe", "vercel"] = "typesafe"
    timeout_seconds: float = Field(default=5, gt=0, le=30)
    shrink_above: float = Field(default=0.6, ge=0.5, le=1)  # chance that something is wrong
    cancel_above: float = Field(default=0.8, ge=0.5, le=1)
    on_error: Literal["block", "allow"] = "allow"

    @model_validator(mode="after")
    def _ordered(self) -> JevConfig:
        if self.cancel_above < self.shrink_above:
            raise ValueError("cancel_above must not be below shrink_above")
        return self


class BrainConfig(_Section):
    # ai: the language model weighs all evidence and decides. strategies: the tested rules decide by
    # themselves. Without a connected AI the strategies decide in any case.
    leader: Literal["ai", "strategies"] = "ai"
    max_spread_to_stop: float = Field(default=0.15, gt=0, le=0.5)
    use_global_context: bool = True
    news: NewsConfig = NewsConfig()
    turmoil: TurmoilConfig = TurmoilConfig()
    jev: JevConfig = JevConfig()
    llm: LLMConfig = LLMConfig()
    learning: LearningConfig = LearningConfig()


class AgentConfig(_Section):
    """The agent in the web interface. It works on a mission by itself, and answers questions."""

    # look: only reads. suggest: every action waits for a click. act: works alone, within `risk`.
    permission: Literal["look", "suggest", "act"] = "act"
    # A second yes, only for acting alone with real money. Without it, `act` asks there.
    accept_live_risk: bool = False
    mission: str = Field(default="", max_length=2000)
    wake_minutes: int = Field(default=0, ge=0, le=1440)  # 0: only works when spoken to

    @field_validator("wake_minutes")
    @classmethod
    def _not_too_often(cls, value: int) -> int:
        if 0 < value < 5:
            raise ValueError("use at least 5 minutes, because every look costs money")
        return value


Source = Literal["model", "strategies", "chart", "news", "events", "account", "lessons"]


class TeamMember(_Section):
    """One AI agent. Whatever it says, code checks the limits and sends the orders."""

    id: str = Field(pattern=r"^[a-z0-9-]{1,40}$")
    name: str = Field(min_length=1, max_length=60)
    # research: reads the news and reports facts. decide: takes the decision, only one can.
    # second: answers on its own, and can only shrink or cancel what the decider wants.
    role: Literal["research", "decide", "second"]
    connection: str = ""  # id of one of `ai.connections`; empty: the usual order
    instructions: str = Field(default="", max_length=2000)
    sources: list[Source] = []  # empty: all
    markets: list[str] = []  # empty: all
    # Only for `second`. shadow: written down, never counted. earned: counts once its doubts proved
    # right. now: counts at once.
    say: Literal["shadow", "earned", "now"] = "earned"
    enabled: bool = True
    look: int = Field(default=0, ge=0, le=8)  # of its robot in the meeting room; 0: by itself


class TeamConfig(_Section):
    members: list[TeamMember] = Field(
        default=[
            TeamMember(id="researcher", name="Researcher", role="research"),
            TeamMember(id="decider", name="Decision maker", role="decide"),
        ],
        max_length=8,
    )
    # Besides every closed bar, the agents look again after so many minutes. 0: only at the bars.
    look_minutes: int = Field(default=10, ge=0, le=1440)
    # The decision maker also says where the price goes first in the markets of
    # `brain.learning.learn_from`. Nothing is traded there. It shows three to four times sooner
    # whether the AI knows anything, for about two questions a day and market.
    guess_elsewhere: bool = False
    # Positions the owner opens by hand. count: they use up the limits. manage: they also get a
    # stop when they have none, and are closed together with the others at a loss limit.
    owner_positions: Literal["count", "manage"] = "count"

    @field_validator("look_minutes")
    @classmethod
    def _not_too_often(cls, value: int) -> int:
        if 0 < value < 5:
            raise ValueError("use at least 5 minutes, because every look costs money")
        return value

    @model_validator(mode="after")
    def _one_decides(self) -> TeamConfig:
        ids = [one.id for one in self.members]
        if len(ids) != len(set(ids)):
            raise ValueError("two agents have the same id")
        if sum(one.role == "decide" and one.enabled for one in self.members) > 1:
            raise ValueError("only one agent can take the decisions")
        return self


class ServiceConfig(_Section):
    poll_seconds: float = Field(default=2, ge=1, le=60)
    watchdog_seconds: float = Field(default=300, ge=60)
    summary_hour: int = Field(default=6, ge=0, le=23)  # in risk.day_timezone


class Config(_Section):
    mode: Literal["demo", "live"] = "demo"
    accept_live_risk: bool = False
    data_dir: Path = Path("data")
    playbook_dir: Path = Path("playbook")  # the owner's rules for the AI, as Markdown files
    plugins: list[str] = []
    broker: BrokerConfig = BrokerConfig()
    markets: list[MarketConfig] = Field(min_length=1)
    risk: RiskConfig = RiskConfig()
    costs: CostConfig = CostConfig()
    brain: BrainConfig = BrainConfig()
    ai: AIConfig = AIConfig()
    agent: AgentConfig = AgentConfig()
    team: TeamConfig = TeamConfig()
    service: ServiceConfig = ServiceConfig()

    @property
    def is_led_by_ai(self) -> bool:
        decides = any(one.role == "decide" and one.enabled for one in self.team.members)
        has_ai = any(one.enabled for one in self.ai.connections)
        return self.brain.leader == "ai" and decides and has_ai

    @model_validator(mode="after")
    def _check(self) -> Config:
        symbols = [m.symbol for m in self.markets]
        if len(symbols) != len(set(symbols)):
            raise ValueError("each symbol may appear only once in markets")
        if self.mode == "live" and not self.accept_live_risk:
            raise ValueError("live mode requires accept_live_risk: true")
        return self
