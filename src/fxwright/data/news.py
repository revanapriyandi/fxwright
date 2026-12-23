"""Scheduled economic events and recent headlines."""

from __future__ import annotations

import json
import logging
import xml.etree.ElementTree as ET
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import NamedTuple
from unicodedata import category, normalize

from fxwright.data.article import plain
from fxwright.data.web import fetch
from fxwright.files import read, write

log = logging.getLogger(__name__)
CALENDAR_FILE = "calendar.json"  # inside the data folder
_FORMAT = 2  # of the cached file
_REFRESH, _RETRY, _STALE = 6 * 3600, 1800, 24 * 3600


class Event(NamedTuple):
    time: float
    currency: str
    title: str
    impact: str = "High"  # High, Medium, Low or Holiday
    forecast: str = ""
    previous: str = ""


class Headline(NamedTuple):
    time: float
    title: str
    source: str
    link: str
    teaser: str = ""  # what the feed itself tells about it


class Calendar:
    """All events of the current week. Only the ones with high impact stop the bot.

    The provider allows only a few downloads, so the bot and the web interface share one file,
    and a restart does not need a new download.
    """

    def __init__(
        self, url: str, cache: Path | None = None, download: Callable[[str], bytes] = fetch
    ) -> None:
        self._url, self._cache, self._download = url, cache, download
        self._events: list[Event] = []
        self._fetched = self._tried = 0.0

    def _load(self) -> None:
        if self._cache is None:
            return
        try:
            stored = json.loads(read(self._cache))
            is_mine = stored["url"] == self._url and stored.get("format") == _FORMAT
            if is_mine and stored["fetched"] > self._fetched:
                self._events = [Event(*row) for row in stored["events"]]
                self._fetched = stored["fetched"]
        except (OSError, ValueError, KeyError, TypeError):
            return  # no copy yet, or an unreadable one: download

    def _save(self) -> None:
        if self._cache is None:
            return
        stored = {
            "format": _FORMAT,
            "url": self._url,
            "fetched": self._fetched,
            "events": self._events,
        }
        write(self._cache, json.dumps(stored))

    def refresh(self, now: float) -> None:
        if now - self._fetched >= _REFRESH:
            self._load()
        if now - self._fetched < _REFRESH or now - self._tried < _RETRY:
            return
        self._tried = now
        try:
            self._events = [
                Event(
                    datetime.fromisoformat(row["date"]).timestamp(),
                    row["country"],
                    row["title"],
                    row["impact"],
                    row.get("forecast") or "",
                    row.get("previous") or "",
                )
                for row in json.loads(self._download(self._url))
            ]
            self._fetched = now
            self._save()
        except Exception as exc:  # external source: anything can go wrong, never fatally
            log.warning("News calendar failed to load: %s", exc)

    def available(self, now: float) -> bool:
        return now - self._fetched <= _STALE

    def between(self, symbol: str, start: float, end: float) -> list[Event]:
        """The events that matter to the bot: high impact, for a currency of this symbol."""
        name = symbol.upper()
        return [e for e in self.all(start, end) if e.impact == "High" and e.currency in name]

    def all(self, start: float, end: float) -> list[Event]:
        return [e for e in self._events if start <= e.time <= end]


class Headlines:
    """Latest headlines from RSS feeds. They cannot be backtested, so only the LLM uses them."""

    def __init__(
        self,
        urls: list[str],
        download: Callable[[str], bytes] = fetch,
        every: float = _RETRY,
        age: float = _STALE,
    ) -> None:
        self._urls, self._download, self._every, self._age = urls, download, every, age
        self._items: list[Headline] = []
        self._next = 0.0

    def items(self, now: float) -> list[Headline]:
        """Newest first. A source that fails keeps its last headlines."""
        if now >= self._next:
            self._next = now + self._every
            with ThreadPoolExecutor(max_workers=8) as pool:
                loaded = dict(zip(self._urls, pool.map(self._load, self._urls), strict=True))
            old = [h for h in self._items if loaded.get(h.source) is None]
            fresh = [h for found in loaded.values() for h in found or []]
            self._items = sorted({h.title: h for h in [*old, *fresh]}.values(), reverse=True)
        return [h for h in self._items if now - h.time <= self._age]

    def latest(self, now: float, limit: int = 25) -> list[str]:
        return [h.title for h in self.items(now)][:limit]

    def _load(self, url: str) -> list[Headline] | None:
        try:
            root = ET.fromstring(self._download(url))  # noqa: S314 - size-capped, no DTD use
            return [found for item in root.iter("item") if (found := _headline(item, url))]
        except Exception as exc:  # external source
            log.warning("Headlines from %s failed: %s", url, exc)
            return None


def _clean(text: str) -> str:
    """No look-alike or invisible letters, which can turn a headline into something else."""
    return "".join(c for c in normalize("NFKC", text) if category(c) not in ("Cf", "Cc")).strip()


def _headline(item: ET.Element, url: str) -> Headline | None:
    title, link = _clean(item.findtext("title", "")), item.findtext("link", "").strip()
    try:
        when = parsedate_to_datetime(item.findtext("pubDate", "")).timestamp()
    except ValueError:
        try:  # some feeds write 2026-12-22 16:30:00, in UTC
            text = item.findtext("pubDate", "").strip()
            when = datetime.fromisoformat(text).replace(tzinfo=UTC).timestamp()
        except ValueError:
            return None
    # The link is shown as a link, so nothing but a normal address may get through.
    link = link if link.startswith("https://") else ""
    return Headline(when, title[:200], url, link, plain(item.findtext("description", ""))[:1000])
