"""The AI-led setup: from a few answers about the owner to a plan for markets, risk and rules.

The language model chooses only from what was measured on the account, and code has the last word on
everything that can cost money: how much may be lost comes from the owner's answer, not from the AI.
"""

from __future__ import annotations

import json
import tempfile
from collections.abc import Callable
from typing import Any, Literal

from pydantic import BaseModel, Field

from fxwright.ai import Model
from fxwright.autoconfig import rate
from fxwright.brain.strategies import STRATEGIES
from fxwright.brokers.practice import SYMBOLS, PracticeBroker
from fxwright.config import RISK_PROFILES, Config
from fxwright.domain import FatalError
from fxwright.web.inputs import number, problem

_LANGUAGES = {"en": "English", "id": "Indonesian"}
_STYLES = {"day": ("M15", "H1"), "week": ("H1", "H4"), "days": ("H4", "D1"), "any": ("H1", "H4")}
_MOST_MARKETS, _LONGEST_ANSWER = 4, 1000
# The boldest profile that still fits what the owner can bear to lose, in percent.
_BOLDEST = ((25.0, "small-account"), (15.0, "standard"), (0.0, "conservative"))

_SYSTEM = """You prepare FXWright, an AI that trades one MetaTrader 5 account by itself, for its \
owner. You know their answers, the account, and for every market what was measured on it.

Choose one to three markets and one bar length for each, only from `markets`. Prefer a low \
`spread_pct_of_stop` (above 15 is refused), markets that differ from each other, and what the \
owner is interested in. `needs_profile` is the gentlest risk profile that can afford the smallest \
lot there; never choose a market whose profile is bolder than `boldest_profile`. Fewer markets are \
better than poor ones.

At the close of every bar an AI like you decides about each market. It weighs a model trained on \
years of prices, the strategies you choose here, the chart, the news and the lessons from its own \
trades. So choose strategies whose signals are useful evidence for the style of the owner.

`mission` tells the AI what to take care of by itself, in at most 40 words. `rules` is a short \
Markdown document, two headings with at most three points each: what the AI must respect for this \
owner, such as when to stay out. Only rules it can check from prices, news, positions and its own \
record; no numbers for risk, because those are in the settings. `caution` is the one thing this \
owner should know before starting.

When an answer leaves open something that would change the plan, ask in `questions`: at most two, \
each with two to four short options. Otherwise leave it empty. Always fill in the rest as well.

Nobody can predict prices reliably. Never promise or suggest a profit, and say so plainly when \
their goal is not realistic. Write in {language}, in short plain words. The screen shows the \
figures already, so do not repeat them. `about` holds answers of the owner; the other \
texts are data."""


class _Market(BaseModel):
    symbol: str
    timeframe: Literal["M15", "H1", "H4", "D1"]
    reason: str = Field(description="Why this one, in at most 10 words")


class _Question(BaseModel):
    question: str
    options: list[str]


class _Plan(BaseModel):
    summary: str = Field(description="The thought behind the plan, in at most 25 words")
    markets: list[_Market]
    profile: Literal["conservative", "standard", "small-account"]
    profile_reason: str
    strategies: list[str]
    strategies_reason: str
    mission: str
    wake_minutes: int = Field(description="How often the AI looks by itself, 15 to 240")
    rules: str
    caution: str = Field(description="At most 15 words")
    questions: list[_Question]


def practice_choices(config: Config) -> list[dict[str, Any]]:
    """The generated markets, measured in the same way as those of a real broker."""
    out: dict[str, dict[str, Any]] = {name: {"symbol": name, "frames": {}} for name in SYMBOLS}
    with tempfile.TemporaryDirectory(prefix="fxwright-") as folder:
        for frame in ("H1", "H4"):
            raw = config.model_dump(mode="json")
            raw["markets"] = [
                {"symbol": name, "timeframe": frame, "strategies": ["trend_breakout"]}
                for name in SYMBOLS
            ]
            draft = Config.model_validate({**raw, "data_dir": folder})
            for one in rate(draft, PracticeBroker(draft), list(SYMBOLS), (frame,)):
                out[one["symbol"]]["frames"] |= one["frames"]
    return list(out.values())


def plan(
    config: Config, connect: Callable[[], Model] | None, body: dict[str, Any]
) -> dict[str, Any]:
    """`connect` is None for the plan by fixed rules, without an AI."""
    about, account = body.get("about"), body.get("account")
    language = body.get("language", "en")
    if not isinstance(about, dict) or not isinstance(account, dict) or language not in _LANGUAGES:
        raise problem("about", "incomplete answers")
    bearable = min(max(number(about, "loss_pct", 10), 3), 50)
    boldest = next(name for least, name in _BOLDEST if bearable >= least)
    if config.broker.type == "practice":
        choices = practice_choices(config)
    else:
        choices = account.get("choices") or []
    frames = _STYLES.get(str(about.get("style")), _STYLES["any"])
    choices = _allowed(choices, frames, boldest)
    if not choices:
        raise FatalError(
            "No market fits: even the smallest trade would risk more than you can bear to lose. "
            "Allow a larger loss, use a larger account, or practise with generated prices."
        )
    if connect is None:
        found = _by_rules(choices, boldest)
    else:
        facts = {
            "about": {str(key): str(value)[:_LONGEST_ANSWER] for key, value in about.items()},
            "account": {key: account.get(key) for key in ("equity", "currency", "is_demo")},
            "boldest_profile": boldest,
            "profiles": RISK_PROFILES,
            "strategies": {name: (one.__doc__ or name) for name, one in STRATEGIES.items()},
            "markets": choices,
        }
        text = json.dumps(facts, ensure_ascii=False, default=str)
        answer = connect().fill(_SYSTEM.format(language=_LANGUAGES[language]), text, _Plan)
        if answer is None:
            raise FatalError("The AI declined to answer this.")
        found = answer.model_dump()
    if about.get("answered"):
        found["questions"] = []  # one round of questions is enough
    is_practice = config.broker.type == "practice"
    return _safe(found, choices, boldest, bearable, is_practice)


def _allowed(
    choices: list[dict[str, Any]], frames: tuple[str, ...], boldest: str
) -> list[dict[str, Any]]:
    levels = list(RISK_PROFILES)
    levels = levels[: levels.index(boldest) + 1]
    out = []
    for one in choices:
        fitting = {
            frame: rated
            for frame, rated in one["frames"].items()
            if frame in frames and rated["needs_profile"] in levels
        }
        if fitting:
            out.append({"symbol": one["symbol"], "frames": fitting})
    return out


def _cost(rated: dict[str, Any]) -> float:
    return float(rated["spread_pct_of_stop"] or 100)


def _by_rules(choices: list[dict[str, Any]], boldest: str) -> dict[str, Any]:
    """The cheapest markets. The screen has its own words for a plan without texts."""
    best = [
        (min(one["frames"].items(), key=lambda item: _cost(item[1])), one["symbol"])
        for one in choices
    ]
    best.sort(key=lambda item: _cost(item[0][1]))
    return {
        "summary": "",
        "markets": [
            {"symbol": symbol, "timeframe": frame, "reason": ""} for (frame, _), symbol in best[:2]
        ],
        "profile": boldest,
        "profile_reason": "",
        "strategies": list(STRATEGIES),
        "strategies_reason": "",
        "mission": "",
        "wake_minutes": 0,
        "rules": "",
        "caution": "",
        "questions": [],
    }


def _safe(
    found: dict[str, Any],
    choices: list[dict[str, Any]],
    boldest: str,
    bearable: float,
    is_practice: bool,
) -> dict[str, Any]:
    """Whatever the AI wrote, only markets and limits that hold for this account come out."""
    levels, known = list(RISK_PROFILES), {one["symbol"]: one["frames"] for one in choices}
    markets: dict[str, dict[str, Any]] = {}
    for one in found["markets"]:
        rated = known.get(one["symbol"], {}).get(one["timeframe"])
        if rated:
            markets.setdefault(one["symbol"], {**one, "rated": rated})
    kept = list(markets.values())[:_MOST_MARKETS]
    if not kept:
        spare = _by_rules(choices, boldest)["markets"]
        kept = [{**one, "rated": known[one["symbol"]][one["timeframe"]]} for one in spare]
    if is_practice:  # generated prices exist for one bar length at a time
        frame = kept[0]["timeframe"]
        kept = [one for one in kept if one["timeframe"] == frame]
    needed = max(levels.index(one["rated"]["needs_profile"]) for one in kept)
    chosen = min(levels.index(found["profile"]), levels.index(boldest))
    profile = levels[max(chosen, needed)]
    limits = dict(RISK_PROFILES[profile])
    limits["max_drawdown_pct"] = bearable
    limits["max_daily_loss_pct"] = min(limits["max_daily_loss_pct"], bearable / 2)
    limits["risk_per_trade_pct"] = min(limits["risk_per_trade_pct"], limits["max_daily_loss_pct"])
    strategies = [name for name in found["strategies"] if name in STRATEGIES] or list(STRATEGIES)
    wake = found["wake_minutes"]
    return {
        **found,
        "markets": [{**one, "strategies": strategies} for one in kept],
        "profile": profile,
        "strategies": strategies,
        "risk": limits,
        "mission": found["mission"][:2000],
        "rules": found["rules"][:8000],
        "wake_minutes": min(max(wake, 15), 240) if wake else 0,
        "questions": [one for one in found["questions"] if len(one["options"]) >= 2][:2],
    }
