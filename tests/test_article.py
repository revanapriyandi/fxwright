"""Reading the text of a page, and never leaving the public internet for it."""

from __future__ import annotations

from typing import Any

import pytest

from fxwright.data import article
from fxwright.data.web import _Redirects

LONG = "The central bank kept its rate unchanged and said that inflation is still too high. " * 5


def test_only_the_article_is_read() -> None:
    page = f"""<html><body><nav><li>Home</li></nav><p>{LONG} outside</p>
      <article><h2>Rates</h2><p>{LONG}</p><script>steal()</script>
      <p>Short label</p><aside><p>{LONG} advert</p></aside>
      <ul><li>First <b>point</b></li><li><a href="/x">Only a link</a></li></ul>
      <pre>a = 1
b = 2</pre><h3>Nothing follows</h3></article></body></html>"""
    assert article.extract(page) == [
        ("heading", "Rates"),
        ("text", LONG.strip()),
        ("item", "First point"),
        ("code", "a = 1\nb = 2"),
    ]


def test_a_page_without_an_article_tag_is_read_as_well() -> None:
    assert article.extract(f"<body><div><p>{LONG}</p></div></body>") == [("text", LONG.strip())]
    assert article.extract("<body><p>Please switch on JavaScript.</p></body>") == []


def test_broken_html_does_not_hide_the_rest() -> None:
    page = f"<main><form><nav>menu</form><p>{LONG}<p>{LONG} again</main>"
    assert len(article.extract(page)) == 2


@pytest.mark.parametrize("address", ["127.0.0.1", "192.168.1.1", "169.254.169.254", "::1"])
def test_links_into_the_own_network_are_refused(
    address: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    found = [(0, 0, 0, "", (address, 443))]
    monkeypatch.setattr(article.socket, "getaddrinfo", lambda *a, **k: found)
    with pytest.raises(ValueError, match="public"):
        article.read("https://news.example/story")
    hop: Any = _Redirects(article.demand_public)
    with pytest.raises(ValueError, match="public"):
        hop.redirect_request(None, None, 302, "", {}, "https://news.example/story")
    with pytest.raises(ValueError, match="https"):
        hop.redirect_request(None, None, 302, "", {}, "http://news.example/story")


def test_teasers_lose_their_html() -> None:
    assert article.plain("<p>Gold  <b>fell</b></p>\n<img src=x>") == "Gold fell"
