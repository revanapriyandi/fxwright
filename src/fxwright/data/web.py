"""Small HTTPS client shared by every third-party source."""

from __future__ import annotations

import json
import urllib.request
from collections.abc import Callable
from typing import Any
from urllib.parse import urlsplit

from fxwright import __version__

# Forex Factory refuses the default name of Python's HTTP client, and FRED never answers a
# request without an Accept header.
_MOST = 20_000_000
_HERE = ("localhost", "127.0.0.1", "::1")
_HEADERS = {"User-Agent": f"fxwright/{__version__}", "Accept": "*/*"}


class _Redirects(urllib.request.HTTPRedirectHandler):
    """Every hop has to pass the same rules as the first address."""

    def __init__(self, check: Callable[[str], None] | None) -> None:
        self._check = check

    def redirect_request(
        self, req: Any, fp: Any, code: int, msg: str, headers: Any, url: str
    ) -> Any:
        _demand_https(url)
        if self._check:
            self._check(url)
        if req.has_header("Authorization"):
            raise ValueError("an API that needs a key must not send it elsewhere")
        return super().redirect_request(req, fp, code, msg, headers, url)


def _demand_https(url: str) -> None:
    if not url.startswith("https://"):
        raise ValueError(f"only https URLs are allowed: {url}")


def _demand_safe(url: str) -> None:
    """A model on the same computer needs no encryption. Everything else does."""
    if not (urlsplit(url).scheme == "http" and urlsplit(url).hostname in _HERE):
        _demand_https(url)


def fetch(
    url: str,
    timeout: float = 15,
    limit: int = 20_000_000,
    check: Callable[[str], None] | None = None,
) -> bytes:
    _demand_https(url)
    return _send(urllib.request.Request(url, headers=_HEADERS), timeout, limit, check)


def post_json(url: str, body: Any, token: str, timeout: float) -> Any:
    _demand_safe(url)
    headers = {**_HEADERS, "Content-Type": "application/json", **_access(token)}
    data = json.dumps(body, ensure_ascii=False).encode()
    return json.loads(_send(urllib.request.Request(url, data, headers), timeout, _MOST, None))


def fetch_json(url: str, token: str, timeout: float) -> Any:
    _demand_safe(url)
    request = urllib.request.Request(url, headers={**_HEADERS, **_access(token)})
    return json.loads(_send(request, timeout, _MOST, None))


def _access(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"} if token else {}


def _send(
    request: urllib.request.Request,
    timeout: float,
    limit: int,
    check: Callable[[str], None] | None,
) -> bytes:
    opener = urllib.request.build_opener(_Redirects(check))
    with opener.open(request, timeout=timeout) as response:
        body: bytes = response.read(limit + 1)
    if len(body) > limit:
        raise ValueError(f"response from {request.full_url} is larger than {limit} bytes")
    return body
