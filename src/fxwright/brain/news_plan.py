"""From a scheduled event to a plan: what to do when the price goes up, and when it goes down.

Studies found no reliable direction left a few minutes after a release, and this bot decides on
closed bars. So a plan never opens a trade by itself: the trained model or a strategy has to point
the same way. See docs/research.md, rules R8 to R12.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

RECENT = 4 * 3600.0  # so long after a release a trade needs a reason besides the news
_BEYOND, _STOP, _TARGET, _SHARE = 0.25, 1.5, 2.25, 0.5  # in usual bar ranges; share of the risk


def plans(facts: dict[str, Any], events: list[dict[str, Any]], now: float) -> list[dict[str, Any]]:
    """One plan per release, from the figures the AI also sees."""
    bars, usual = facts["chart"]["last_bars_open_high_low_close"], facts["usual_bar_range"]
    if not bars or not usual:
        return []
    high, low = max(row[1] for row in bars), min(row[2] for row in bars)
    found = []
    for event in events:
        minutes = round((_time(event) - now) / 60)
        scenarios = [
            _scenario("up", high + _BEYOND * usual, 1, usual),
            _scenario("down", low - _BEYOND * usual, -1, usual),
        ]
        found.append(
            {
                **event,
                "minutes_from_now": minutes,
                "is_out": minutes <= 0,
                "scenarios": scenarios,
                "conditions": "The first bar after the release has closed beyond the level, the "
                "spread is normal again, and the trained model or a strategy points the same way.",
            }
        )
    return found


def _scenario(name: str, level: float, side: int, usual: float) -> dict[str, Any]:
    return {
        "if_price_goes": name,
        "beyond": float(f"{level:.6g}"),
        "stop": float(f"{level - side * _STOP * usual:.6g}"),
        "target": float(f"{level + side * _TARGET * usual:.6g}"),
        "share_of_risk": _SHARE,
    }


def _time(event: dict[str, Any]) -> float:
    return datetime.fromisoformat(event["time_utc"]).timestamp()


def fresh_release(known: dict[str, Any]) -> str:
    """The latest important release that is still moving this market, or nothing."""
    out = [p for p in known.get("news_plans", []) if p["is_out"]]
    recent = [p for p in out if -p["minutes_from_now"] * 60 <= RECENT]
    return f"{recent[-1]['currency']} {recent[-1]['title']}" if recent else ""


def supporters(known: dict[str, Any], side: int) -> list[str]:
    """What besides the news speaks for this direction."""
    word, found = "buy" if side > 0 else "sell", []
    model = known.get("trained_model")
    if model and model[f"chance_{word}_wins"] >= model["chance_needed"]:
        found.append("trained_model")
    return found + [s["name"] for s in known.get("strategies", []) if s.get("side") == word]
