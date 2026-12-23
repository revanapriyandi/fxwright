"""HTTP on the standard library: access checks, static files and JSON answers."""

from __future__ import annotations

import json
import logging
import math
import time
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from typing import TYPE_CHECKING, Any
from urllib.parse import parse_qs, unquote, urlsplit

from fxwright.ai.openrouter import DONE
from fxwright.domain import BrokerError, FatalError
from fxwright.web import routes
from fxwright.web.auth import PASSWORD, is_loopback
from fxwright.web.inputs import Invalid, json_object

if TYPE_CHECKING:
    from fxwright.web.server import Server

log = logging.getLogger(__name__)
_STATIC = Path(__file__).parent / "static"
_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".woff2": "font/woff2",
}
_HEADERS = {
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; object-src 'none'; "
    # The component library sets styles from code. Scripts stay limited to our own files.
    "style-src 'self' 'unsafe-inline'; "
    "base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
}
_MAX_BODY = 30_000_000
_MOST_SYMBOLS = 500
_LIVE_SECONDS, _SIGN_OF_LIFE = 0.2, 1.0


def _finite(value: Any) -> Any:
    """JSON has no infinity or NaN."""
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    if isinstance(value, dict):
        return {k: _finite(v) for k, v in value.items()}
    if isinstance(value, list | tuple):
        return [_finite(v) for v in value]
    return value


class Handler(BaseHTTPRequestHandler):
    server: Server
    server_version, sys_version = "FXWright", ""
    protocol_version = "HTTP/1.1"
    timeout = 60

    def log_message(self, format: str, *args: Any) -> None:
        """Requests are noise next to the bot's own log."""

    def do_GET(self) -> None:
        self._answer(self._get)

    do_HEAD = do_GET

    def do_POST(self) -> None:
        self._answer(self._post)

    # --- requests ---
    def _answer(self, handle: Callable[[str, dict[str, str]], None]) -> None:
        url = urlsplit(self.path)
        query = {k: v[-1] for k, v in parse_qs(url.query).items()}
        try:
            if self.server.app.sessions.allows_host(self.headers.get("Host", "")):
                handle(url.path, query)
            else:
                self.close_connection = True
                self._error(403, f"Set {PASSWORD} to use another address.")
        except Invalid as exc:
            self._json(422, {"error": "Some values need attention.", "fields": exc.errors})
        except (FatalError, BrokerError) as exc:
            self._error(409, str(exc))
        except ConnectionError:
            self.close_connection = True  # the browser left
        except Exception as exc:
            log.exception("Request failed: %s", url.path)
            self._error(500, f"{type(exc).__name__}: {exc}")

    def _get(self, path: str, query: dict[str, str]) -> None:
        app = self.server.app
        if path == "/api/ping":
            self._json(200, {"app": "fxwright"})
        elif path == "/signed-in":  # back from the page of OpenRouter, in the owner's browser
            app.signed_in(query.get("code", ""), query.get("state", "")[:200])
            self._send(200, DONE, "text/html; charset=utf-8")
        elif not path.startswith(("/api/", "/charts/")):
            self._file(_STATIC, path.lstrip("/") or "index.html")
        elif not self._is_logged_in():
            self._error(401, "Log in first.")
        elif path.startswith("/charts/"):
            self._file(app.config().data_dir / "charts", path.removeprefix("/charts/"))
        elif path == "/api/screen":
            self._send(200, app.screen.picture(), "image/jpeg")
        elif path == "/api/live":
            self._stream(query.get("symbols", "").split(",")[:_MOST_SYMBOLS])
        else:
            self._route(routes.GET.get(path), routes.Request(app, query))

    def _post(self, path: str, query: dict[str, str]) -> None:
        raw = self._body()
        if raw is None:
            self.close_connection = True
            self._error(413, "Too large.")
        elif self.headers.get("X-FXWright") != "1":
            self._error(403, "Refused: this did not come from the interface.")
        elif path == "/api/login":
            self._login(raw)
        elif not self._is_logged_in():
            self._error(401, "Log in first.")
        else:
            is_here = is_loopback(self.client_address[0])
            self._route(routes.POST.get(path), routes.Request(self.server.app, query, raw, is_here))

    def _body(self) -> bytes | None:
        length = self.headers.get("Content-Length", "")
        if not length.isdigit() or int(length) > _MAX_BODY:
            return None
        return self.rfile.read(int(length))

    def _is_logged_in(self) -> bool:
        return self.server.app.sessions.allows(self.headers.get("Cookie", ""))

    def _login(self, raw: bytes) -> None:
        cookie = self.server.app.sessions.login(str(json_object(raw).get("password", "")))
        if cookie is None:
            self._error(401, "Wrong password.")
        else:
            is_https = self.headers.get("X-Forwarded-Proto") == "https"
            self._json(200, {"ok": True}, {"Set-Cookie": cookie + "; Secure" * is_https})

    def _route(self, route: routes.Route | None, request: routes.Request) -> None:
        if route is None:
            self._error(404, "Not found")
        else:
            self._json(200, route(request))

    def _stream(self, symbols: list[str]) -> None:
        """Quotes as server-sent events, whenever something moved. Ends when the page is left."""
        self.close_connection = True
        self.send_response(200)
        kind = {"Content-Type": "text/event-stream; charset=utf-8", "Connection": "close"}
        for name, value in {**kind, **_HEADERS}.items():
            self.send_header(name, value)
        self.end_headers()
        last, quiet = None, 0.0
        while True:
            try:
                now = self.server.app.feed.live([s for s in symbols if s])
            except (BrokerError, FatalError) as exc:
                now = {"error": str(exc)}
            flow = now.pop("flow", None)
            if now != last or quiet >= _SIGN_OF_LIFE:
                last, quiet = now, 0.0
                sent = {**now, "flow": flow, "at": time.time() * 1000}
                self.wfile.write(b"data: " + self._encode(sent) + b"\n\n")
            self.wfile.flush()
            time.sleep(_LIVE_SECONDS)
            quiet += _LIVE_SECONDS

    # --- answers ---
    @staticmethod
    def _encode(data: Any) -> bytes:
        return json.dumps(_finite(data), allow_nan=False, ensure_ascii=False).encode()

    def _send(
        self, status: int, body: bytes, kind: str, headers: dict[str, str] | None = None
    ) -> None:
        self.send_response(status)
        size = {"Content-Type": kind, "Content-Length": str(len(body))}
        for name, value in {**size, **_HEADERS, **(headers or {})}.items():
            self.send_header(name, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _json(self, status: int, data: Any, headers: dict[str, str] | None = None) -> None:
        self._send(status, self._encode(data), "application/json; charset=utf-8", headers)

    def _error(self, status: int, message: str) -> None:
        self._json(status, {"error": message})

    def _file(self, folder: Path, name: str) -> None:
        path = (folder / unquote(name)).resolve()
        kind = _TYPES.get(path.suffix)
        if kind is None or not path.is_relative_to(folder.resolve()) or not path.is_file():
            self._error(404, "Not found")
        else:
            self._send(200, path.read_bytes(), kind)
