"""One click to OpenRouter: the browser asks the owner, and hands over a key of its own."""

from __future__ import annotations

import base64
import hashlib
import secrets
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Any
from urllib.parse import parse_qs, urlencode, urlsplit

from fxwright.ai.elsewhere import Elsewhere
from fxwright.data.web import post_json
from fxwright.domain import FatalError

_SIGN_IN, _EXCHANGE = "https://openrouter.ai/auth", "https://openrouter.ai/api/v1/auth/keys"
_WAIT = 300.0
DONE = b"<!doctype html><meta charset=utf-8><title>FXWright</title><p>Done. You can close this tab."


def _address(callback: str, verifier: str, state: str) -> str:
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
    query = {
        "callback_url": callback,
        "code_challenge": challenge.rstrip(b"=").decode(),
        "code_challenge_method": "S256",
        "key_label": "FXWright",
        "state": state,
    }
    return f"{_SIGN_IN}?{urlencode(query)}"


def _trade_in(code: str, verifier: str, exchange: Any) -> str:
    body = {"code": code, "code_verifier": verifier, "code_challenge_method": "S256"}
    try:
        return str(exchange(_EXCHANGE, body, "", 30)["key"])
    except (OSError, ValueError, KeyError, TypeError) as exc:
        raise FatalError("The sign-in was not completed.") from exc


def sign_in_elsewhere(origin: str, elsewhere: Elsewhere, exchange: Any = post_json) -> str:
    """On a server the page returns to the interface, at the address the owner's browser uses."""
    verifier, state = secrets.token_urlsafe(48), secrets.token_urlsafe(24)
    elsewhere.show(_address(f"{origin}/signed-in", verifier, state))
    answer = elsewhere.wait()
    if answer is None:
        raise FatalError("Nobody signed in in time.")
    if not secrets.compare_digest(answer.get("state", ""), state):
        raise FatalError("The sign-in was not completed.")
    return _trade_in(answer.get("code", ""), verifier, exchange)


def sign_in(open_page: Any = webbrowser.open, exchange: Any = post_json) -> str:
    """The new key. Only this computer can answer the question it asks."""
    verifier, state = secrets.token_urlsafe(48), secrets.token_urlsafe(24)
    found: list[str] = []

    class Answer(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            query = parse_qs(urlsplit(self.path).query)
            is_ours = secrets.compare_digest(query.get("state", [""])[0], state)
            if is_ours and query.get("code"):
                found.append(query["code"][0])
            self.send_response(200 if is_ours else 404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(DONE if is_ours else b"")

        def log_message(self, *_: Any) -> None:
            """The address holds a code, which must not end up in a log."""

    with HTTPServer(("127.0.0.1", 0), Answer) as server:
        server.timeout = 1
        open_page(_address(f"http://localhost:{server.server_port}/done", verifier, state))
        end = time.monotonic() + _WAIT
        while not found:
            if time.monotonic() > end:
                raise FatalError("Nobody signed in within five minutes.")
            server.handle_request()
    return _trade_in(found[0], verifier, exchange)
