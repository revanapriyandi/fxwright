"""Jev reads every new headline and tells which ones can move prices."""

from __future__ import annotations

import threading
from collections.abc import Callable, Iterable

from fxwright.jev import Jev

_AT_ONCE, _MOST_KEPT = 40, 2000


class Marker:
    def __init__(self, connect: Callable[[], Jev | None]) -> None:
        self._connect = connect
        self._chances: dict[str, float | None] = {}  # None while Jev is reading
        self._guard = threading.Lock()

    def chances(self, titles: Iterable[str]) -> dict[str, float | None]:
        """What is known right now. New titles are read in the background."""
        titles = list(titles)
        with self._guard:
            fresh = [title for title in titles if title not in self._chances]
            jev = self._connect() if fresh else None
            if jev:
                self._chances.update(dict.fromkeys(fresh))
                threading.Thread(target=self._read, args=(jev, fresh), daemon=True).start()
            return {title: self._chances.get(title) for title in titles}

    def _read(self, jev: Jev, titles: list[str]) -> None:
        for start in range(0, len(titles), _AT_ONCE):
            part = titles[start : start + _AT_ONCE]
            state = {"headlines": {f"h{i}": title for i, title in enumerate(part)}}
            questions = {
                f"h{i}": f"Headline h{i} reports something new that can move the price of a major "
                "currency or of gold today"
                for i in range(len(part))
            }
            answer = jev.ask(state, questions)
            with self._guard:
                for i, title in enumerate(part):
                    if answer:
                        self._chances[title] = answer[f"h{i}"]
                    else:  # asked again with the next look at the news
                        self._chances.pop(title, None)
                while len(self._chances) > _MOST_KEPT:
                    self._chances.pop(next(iter(self._chances)))
