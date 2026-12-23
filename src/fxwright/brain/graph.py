"""A decision taken apart: what spoke for it, what against it, and what does not add up.

Everything here is worked out by code from what was written down at that moment. The AI does not
grade its own evidence: what a language model says about its reasons is a claim, not a record.
See docs/research.md, rules R26 to R30.
"""

from __future__ import annotations

import re
from datetime import datetime
from typing import Any, Literal

Side = Literal["for", "against", "neutral"]
_NUMBER = re.compile(r"(?<![\w.])\d+(?:[.,]\d+)?")
_OLD = 3 * 3600  # seconds without any headline before the news counts as stale


def _node(id: str, kind: str, name: str, side: Side, **more: Any) -> dict[str, Any]:
    return {"id": id, "kind": kind, "name": name, "side": side, **more}


def _side(evidence: int, action: int) -> Side:
    if not evidence:
        return "neutral"
    if not action:  # waiting: whatever wanted a trade speaks against it
        return "against"
    return "for" if evidence == action else "against"


def _direction(action: str) -> int:
    return {"buy": 1, "sell": -1}.get(action, 0)


def _model(known: dict[str, Any], action: int) -> list[dict[str, Any]]:
    model = known.get("trained_model")
    if not model:
        return [_node("trained_model", "signal", "trained_model", "neutral", missing=True)]
    buy, sell, need = (model[k] for k in ("chance_buy_wins", "chance_sell_wins", "chance_needed"))
    leans = 0 if max(buy, sell) < need else 1 if buy >= sell else -1
    # A trade the model gives too small a chance is a trade against the model.
    side = _side(leans, action) if leans or not action else "against"
    return [_node("trained_model", "signal", "trained_model", side, values=model)]


def _strategies(known: dict[str, Any], action: int) -> list[dict[str, Any]]:
    return [
        _node(
            f"strategy:{one['name']}",
            "signal",
            one["name"],
            _side(_direction(one.get("side", "")), action),
            text=one.get("now", ""),
            values=one.get("on_unseen_prices"),
        )
        for one in known.get("strategies", [])
    ]


def _news(known: dict[str, Any], action: int) -> list[dict[str, Any]]:
    world, market = known.get("world") or {}, str(known.get("market", "")).upper()
    out = []
    for i, one in enumerate(world.get("findings", [])):
        effect = {"lifts": 1, "lowers": -1}.get(one["effect"], 0)
        first = 1 if market.startswith(one["currency"]) else -1 if one["currency"] in market else 0
        # What nobody would trade on any more does not count as support either.
        counts = one["priced_in"] != "yes"
        out.append(
            _node(
                f"news:{i}",
                "news",
                one["what"],
                _side(effect * first, action) if counts and first else "neutral",
                values={k: one[k] for k in ("strength", "against_forecast", "priced_in", "hours")},
                source=one.get("source", ""),
                link=one.get("link", ""),
                time=one.get("time_utc", ""),
                text=one.get("title", ""),
            )
        )
    for i, plan in enumerate(known.get("news_plans", [])):
        out.append(
            _node(
                f"event:{i}",
                "event",
                f"{plan['currency']} {plan['title']}",
                "neutral",
                time=plan["time_utc"],
                plan=plan,
            )
        )
    return out


def _account(known: dict[str, Any], action: int) -> list[dict[str, Any]]:
    account, market = known.get("account") or {}, known.get("market")
    return [
        _node(
            f"owner:{i}",
            "owner",
            f"{one['side']} {one['symbol']}",
            _side(_direction(one["side"]), action) if one["symbol"] == market else "neutral",
            values={k: one.get(k) for k in ("lots", "entry", "stop", "result")},
        )
        for i, one in enumerate(account.get("opened_by_owner", []))
    ]


def _talk(known: dict[str, Any]) -> list[dict[str, Any]]:
    return [
        _node(f"talk:{i}", "talk", one["said"], "neutral", text=one["said"])
        for i, one in enumerate(known.get("owner_says", []))
    ]


def _agents(said: list[dict[str, Any]], action: int) -> list[dict[str, Any]]:
    out = []
    for one in said:
        if one["role"] == "decide":
            continue
        answer = one["answer"] or {}
        side: Side = "neutral"
        if one["role"] == "second" and answer:
            wants = _direction(answer["action"])
            side = "for" if wants == action else "against"
        out.append(
            _node(
                f"agent:{one['id']}",
                "agent",
                one["name"],
                side,
                text=answer.get("reason", one["problem"]),
                values={"action": answer.get("action"), "seconds": one["seconds"]},
                role=one["role"],
                missing=not answer,
                counted=one.get("counted", True),
            )
        )
    return out


def _checks(reasons: list[str]) -> list[dict[str, Any]]:
    """What the code said after the AI. Only the last ones can have stopped a trade."""
    return [
        _node(f"check:{i}", "check", text.split(":")[0], "neutral", text=text)
        for i, text in enumerate(reasons[1:])
    ]


# --- what does not add up ---
def _known_numbers(value: Any, found: set[float]) -> set[float]:
    if isinstance(value, bool) or value is None:
        return found
    if isinstance(value, int | float):
        found.add(abs(float(value)))
    elif isinstance(value, str):
        found.update(float(n.replace(",", ".")) for n in _NUMBER.findall(value))
    elif isinstance(value, dict):
        for one in value.values():
            _known_numbers(one, found)
    elif isinstance(value, list | tuple):
        for one in value:
            _known_numbers(one, found)
    return found


def invented_numbers(reason: str, *given: Any) -> list[str]:
    """Figures in the reason that are nowhere in the evidence, also not rounded or as a percent."""
    known: set[float] = set()
    for one in given:
        _known_numbers(one, known)
    wrong = []
    for text in _NUMBER.findall(reason):
        value, digits = float(text.replace(",", ".")), len(re.split(r"[.,]", text)[-1])
        digits = digits if re.search(r"[.,]", text) else 0
        if value <= 10 and not digits:
            continue  # counting words, such as "2 of 3"
        near = 0.51 * 10**-digits
        if not any(abs(k - value) <= near or abs(k * 100 - value) <= near for k in known):
            wrong.append(text)
    return wrong


def problems(thought: dict[str, Any]) -> list[dict[str, str]]:
    """Faults in how the decision came about. They say nothing about how it ended."""
    body, found = thought["body"], []
    known, said = body["known"], body["said"]
    lead = next((one for one in said if one["role"] == "decide"), None)
    answer = (lead or {}).get("answer") or {}
    action = _direction(answer.get("action", "wait"))

    def add(kind: str, about: str, text: str) -> None:
        found.append({"kind": kind, "about": about, "text": text})

    if not known.get("trained_model"):
        add("missing", "trained_model", "The trained model gave no figure.")
    world = known.get("world") or {}
    if world and not world.get("calendar_available", True):
        add("missing", "events", "The calendar of events could not be loaded.")
    times = [one.get("time_utc") for one in world.get("headlines_last_24h", [])]
    times += [one.get("time_utc") for one in world.get("findings", [])]
    newest = max((_seconds(t) for t in times if t), default=0.0)
    if newest and thought["time"] - newest > _OLD:
        add("stale", "news", "The newest headline is more than three hours old.")
    for one in said:
        if one["problem"]:
            add("missing", f"agent:{one['id']}", f"{one['name']}: {one['problem']}")
    if not answer:
        return found
    figures = {name: answer.get(name) for name in ("stop", "target", "share")}
    wrong = invented_numbers(answer["reason"], known, figures)
    if wrong:
        add("mismatch", "decision", f"Not in the evidence: {', '.join(wrong[:5])}")
    if action:
        for node in [*_model(known, action), *_strategies(known, action), *_news(known, action)]:
            if node["side"] == "against":
                add("conflict", node["id"], f"{node['name']} speaks against it")
    return found


def _seconds(text: str) -> float:
    try:
        return datetime.fromisoformat(text).timestamp()
    except ValueError:
        return 0.0


def graph(thought: dict[str, Any]) -> dict[str, Any]:
    """Nodes around one decision. `weight` is there only where the influence was measured."""
    body = thought["body"]
    known, said = body["known"], body["said"]
    lead = next((one for one in said if one["role"] == "decide"), None)
    answer = (lead or {}).get("answer") or {}
    action = _direction(answer.get("action", "wait"))
    nodes = [
        *_model(known, action),
        *_strategies(known, action),
        *_news(known, action),
        *_account(known, action),
        *_talk(known),
        *_agents(said, action),
        *_checks(body.get("reasons", [])),
        *(
            _node(f"incident:{i}", "incident", one["kind"], "neutral", text=one["what"])
            for i, one in enumerate(body.get("incidents", []))
        ),
    ]
    measured = body.get("influence") or {}
    for node in nodes:
        share = measured.get(GROUPS.get(node["kind"], ""), None)
        node["weight"] = share["changed"] / share["asked"] if share and share["asked"] else None
    researcher = next((n["id"] for n in nodes if n.get("role") == "research"), None)
    links = [
        {
            "from": node["id"],
            "to": researcher if researcher and node["kind"] == "news" else "decision",
        }
        for node in nodes
    ]
    return {
        "decision": {
            "action": answer.get("action", "none"),
            "reason": answer.get("reason", (lead or {}).get("problem", "")),
            "agent": (lead or {}).get("name", ""),
            "stop": answer.get("stop"),
            "target": answer.get("target"),
            "share": answer.get("share"),
        },
        "nodes": nodes,
        "links": links,
        "problems": problems(thought),
        "influence": measured or None,
        "influence_problem": body.get("influence_problem"),
    }


# Which part of the evidence is taken away to measure what a kind of node did.
GROUPS = {
    "signal": "signals",
    "news": "news",
    "event": "events",
    "owner": "account",
    "talk": "talk",
}
REMOVED: dict[str, tuple[str, ...]] = {
    "signals": ("trained_model", "strategies"),
    "chart": ("chart", "larger_chart", "regime", "usual_bar_range"),
    "news": ("world",),
    "events": ("news_plans",),
    "account": ("account", "experience"),
    "talk": ("owner_says",),
}
