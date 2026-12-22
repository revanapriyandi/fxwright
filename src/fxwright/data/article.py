"""The readable part of a web page, without a browser and without the page's own code."""

from __future__ import annotations

import ipaddress
import re
import socket
from html.parser import HTMLParser
from typing import Any, Literal, NamedTuple
from urllib.parse import urlsplit

from fxwright.data.web import fetch

_MOST_BYTES, _MOST_BLOCKS, _MOST_TEXT = 5_000_000, 250, 60_000
_ENOUGH = 400  # characters; less than this is not an article
_SHORT = 40  # a paragraph below this is usually a label, a date or a button

Kind = Literal["heading", "text", "item", "code"]
_KINDS: dict[str, Kind] = {
    **dict.fromkeys(("h2", "h3", "h4"), "heading"),
    "p": "text",
    "li": "item",
    "pre": "code",
}
_NOISE = {
    *("script", "style", "noscript", "template", "svg", "iframe", "figure"),
    *("nav", "aside", "footer", "header", "form", "button", "select", "dialog"),
}
_BREAKS = frozenset({"br", "div", "time", "td"})  # words around them do not belong together
_AREAS = ("article", "main", "body")  # the most precise one with enough text wins


class Block(NamedTuple):
    kind: Kind
    text: str


class _Reader(HTMLParser):
    def __init__(self, area: str) -> None:
        super().__init__(convert_charrefs=True)
        self.blocks: list[Block] = []
        self._area, self._inside = area, 0
        self._noise: list[str] = []
        self._kind: Kind | None = None
        self._parts: list[str] = []
        self._linked = 0  # characters of the current block that are links
        self._in_link = False

    def handle_starttag(self, tag: str, attrs: Any) -> None:
        if tag == self._area:
            self._inside += 1
        elif tag in _NOISE:
            self._noise.append(tag)
        elif tag == "a":
            self._in_link = True
        elif tag in _BREAKS:
            self._parts.append("\n" if self._kind == "code" else " ")
        elif tag in _KINDS and self._kind != "code":
            self._finish()
            self._kind = _KINDS[tag]

    def handle_endtag(self, tag: str) -> None:
        if tag == self._area:
            self._finish()
            self._inside = max(self._inside - 1, 0)
        elif tag in self._noise:  # an unclosed tag inside ends together with it
            while self._noise.pop() != tag:
                pass
        elif tag == "a":
            self._in_link = False
        elif _KINDS.get(tag) == self._kind:
            self._finish()

    def handle_data(self, data: str) -> None:
        if self._inside and not self._noise and self._kind:
            self._parts.append(data)
            self._linked += len(data.strip()) if self._in_link else 0

    def _finish(self) -> None:
        kind, raw, linked = self._kind, "".join(self._parts), self._linked
        self._kind, self._parts, self._linked = None, [], 0
        text = raw.strip("\n") if kind == "code" else re.sub(r"\s+", " ", raw).strip()
        if kind is None or not text or linked > len(text) / 2:
            return
        if kind == "text" and len(text) < _SHORT and not text.endswith((".", "!", "?", ":")):
            return
        block = Block(kind, text)
        if block not in self.blocks[-20:]:  # pages repeat quotes and teasers
            self.blocks.append(block)


def extract(html: str) -> list[Block]:
    """The headings, paragraphs and lists of the main text. Empty when there is none."""
    for area in _AREAS:
        reader = _Reader(area)
        reader.feed(html)
        blocks = _trim(reader.blocks)
        if sum(len(b.text) for b in blocks if b.kind != "heading") >= _ENOUGH:
            return blocks
    return []


def _trim(blocks: list[Block]) -> list[Block]:
    kept, size = [], 0
    for block in blocks[:_MOST_BLOCKS]:
        size += len(block.text)
        if size > _MOST_TEXT:
            break
        kept.append(block)
    while kept and kept[-1].kind == "heading":  # nothing follows it
        kept.pop()
    return kept


def plain(html: str) -> str:
    """The words of a short piece of HTML, such as the teaser in a feed."""
    return re.sub(r"\s+", " ", re.sub(r"<[^>]*>", " ", html)).strip()


def read(link: str) -> list[Block]:
    demand_public(link)
    return extract(fetch(link, limit=_MOST_BYTES, check=demand_public).decode("utf-8", "replace"))


def demand_public(link: str) -> None:
    """A link from a feed must not reach into the owner's own network."""
    host = urlsplit(link).hostname or ""
    for found in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM):
        if not ipaddress.ip_address(found[4][0]).is_global:
            raise ValueError(f"{host} is not a public address")
