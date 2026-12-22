"""Lessons from earlier trades, kept in the journal and told to the AI before the next ones."""

from __future__ import annotations

from fxwright.store import Store

KEY = "lessons"


def recall(store: Store, symbol: str, strategy: str, most: int = 8) -> list[str]:
    """The lessons that fit best: same strategy and market first, then either, newest first."""
    lessons = [one for one in store.get(KEY, []) if not one["is_chance"]]
    lessons.sort(key=lambda one: -((one["symbol"] == symbol) + (one["strategy"] == strategy)))
    return [
        f"{one['symbol']} {one['strategy']} {one['r']:+.1f}R: {one['lesson']}"
        for one in lessons[:most]
    ]
