"""A real server on a free port, and a small client for it."""

from __future__ import annotations

import http.client
import json
import threading
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from fxwright.web.server import Server

PRACTICE: dict[str, Any] = {
    "broker": {"type": "practice"},
    "markets": [{"symbol": "EURUSD", "strategies": ["trend_breakout"]}],
    "brain": {
        "use_global_context": False,
        "news": {"enabled": False},
        "turmoil": {"enabled": False},
    },
}


class Client:
    def __init__(self, server: Server, folder: Path) -> None:
        self.server, self.folder = server, folder
        self.cookie = ""

    def send(
        self, method: str, path: str, body: Any = None, headers: dict[str, str] | None = None
    ) -> tuple[int, Any, http.client.HTTPMessage]:
        connection = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=30)
        sent = {"X-FXWright": "1", "Cookie": self.cookie, **(headers or {})}
        raw = body if isinstance(body, bytes) else json.dumps(body or {}).encode()
        connection.request(method, path, raw if method == "POST" else None, sent)
        answer = connection.getresponse()
        content = answer.read()
        connection.close()
        is_json = answer.headers["Content-Type"].startswith("application/json")
        return answer.status, json.loads(content) if is_json else content, answer.headers

    def get(self, path: str, **headers: str) -> tuple[int, Any]:
        return self.send("GET", path, headers=headers)[:2]

    def post(self, path: str, body: Any = None) -> tuple[int, Any]:
        return self.send("POST", path, body)[:2]


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Client]:
    for name in ("FXWRIGHT_WEB_PASSWORD", "FXWRIGHT_TELEGRAM_TOKEN", "FXWRIGHT_TELEGRAM_CHAT_ID"):
        monkeypatch.delenv(name, raising=False)
    server = Server(tmp_path / "config.yaml", port=0)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield Client(server, tmp_path)
    server.shutdown()
    server.server_close()


@pytest.fixture
def practice(client: Client) -> Client:
    status, _ = client.post("/api/settings", {"config": PRACTICE})
    assert status == 200
    return client
