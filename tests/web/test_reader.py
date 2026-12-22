"""Articles inside the interface, and their summaries."""

from __future__ import annotations

import time
import urllib.error
from types import SimpleNamespace
from typing import Any

import pytest

from fxwright.data.article import Block
from fxwright.data.news import Headline
from fxwright.domain import FatalError
from fxwright.web.reader import Effect, Reader, Summary

from .conftest import Client

LINK = "https://news.example/story"
STORY = Headline(1_770_000_000, "Rates held", "https://news.example/feed", LINK, "A short teaser.")
SUMMARY = Summary(
    gist="Rates stay.",
    points=["No change."],
    effects=[Effect(currency="USD", direction="unclear", why="Expected.")],
    importance="high",
    caution="",
)


class FakeModel:
    def __init__(self, answer: Summary | None = SUMMARY) -> None:
        self.asked: list[tuple[str, str]] = []
        self._answer = answer

    def fill(self, system: str, text: str, shape: Any) -> Any:
        self.asked.append((system, text))
        return self._answer


def reader(client: Client, model: Any, read: Any) -> Reader:
    known = {LINK: STORY}
    return Reader(known.get, client.server.app.config, lambda: model, read)


def test_an_article_is_summed_up_once_per_language(practice: Client) -> None:
    model = FakeModel()
    desk = reader(practice, model, lambda link: [Block("text", "The bank waits.")])
    assert desk.open(LINK)["blocks"] == [{"kind": "text", "text": "The bank waits."}]
    first = desk.summary(LINK, "id")
    assert desk.summary(LINK, "id") == first
    assert (first["gist"], first["from_teaser"]) == ("Rates stay.", False)
    assert len(model.asked) == 1
    assert "Indonesian" in model.asked[0][0]
    desk.summary(LINK, "en")
    assert len(model.asked) == 2


def test_a_website_that_refuses_leaves_the_teaser(practice: Client) -> None:
    def refuse(link: str) -> list[Block]:
        raise urllib.error.HTTPError(link, 403, "", {}, None)  # type: ignore[arg-type]

    model = FakeModel()
    desk = reader(practice, model, refuse)
    assert desk.open(LINK)["missing"] == "refused"
    assert desk.summary(LINK, "en")["from_teaser"] is True
    assert "A short teaser." in model.asked[0][1]


def test_a_refusal_is_not_kept(practice: Client) -> None:
    desk = reader(practice, FakeModel(None), lambda link: [])
    with pytest.raises(FatalError, match="declined"):
        desk.summary(LINK, "en")


def test_only_listed_articles_can_be_opened(practice: Client) -> None:
    practice.server.app._headlines = SimpleNamespace(items=lambda now: [STORY])  # type: ignore[assignment]
    for source in practice.server.app._libraries.values():
        source._next = time.time() + 999
    assert practice.get("/api/article?link=https://127.0.0.1/secret")[0] == 422
    assert practice.get("/api/article?link=")[0] == 422
    assert practice.post("/api/article/summary", {"link": LINK, "language": "xx"})[0] == 422
