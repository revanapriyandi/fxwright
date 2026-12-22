"""The interface controls money, so who may talk to it matters more than how it looks."""

from __future__ import annotations

from pathlib import Path

import pytest

from fxwright.domain import FatalError
from fxwright.web.server import Server

from .conftest import Client

SECRET = "correct horse battery"


@pytest.mark.parametrize("host", ["evil.example", "127.0.0.1.evil.example", "[bad"])
def test_a_foreign_name_is_refused(client: Client, host: str) -> None:
    assert client.get("/api/state", Host=host)[0] == 403


def test_a_foreign_website_cannot_change_anything(practice: Client) -> None:
    status, _, _ = practice.send("POST", "/api/bot", {"action": "halt"}, {"X-FXWright": ""})
    assert status == 403
    assert practice.get("/api/state")[1]["status"]["halted"] is None


@pytest.mark.parametrize(
    "path",
    [
        "/../../.env",
        "/..%2f..%2f.env",
        "/charts/..%2f..%2f.env",
        "/charts/../../config.yaml",
        "/charts/C:%5CWindows%5Cwin.ini",
    ],
)
def test_only_public_files_are_served(practice: Client, path: str) -> None:
    practice.post(
        "/api/settings", {"config": _config(practice), "secrets": {"ANTHROPIC_API_KEY": "k"}}
    )
    assert practice.get(path)[0] == 404


def test_other_devices_need_a_password(tmp_path: Path) -> None:
    with pytest.raises(FatalError, match="FXWRIGHT_WEB_PASSWORD"):
        Server(tmp_path / "config.yaml", host="0.0.0.0", port=0)


def test_password_guards_everything_but_the_page_itself(
    practice: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("fxwright.web.auth.time.sleep", lambda _: None)
    body = {"config": _config(practice), "secrets": {"FXWRIGHT_WEB_PASSWORD": SECRET}}
    assert practice.post("/api/settings", body)[0] == 200

    assert practice.get("/api/state")[0] == 401
    assert practice.get("/charts/outlook_EURUSD.png")[0] == 401
    assert practice.post("/api/bot", {"action": "halt"})[0] == 401
    assert practice.post("/api/login", {"password": "wrong"})[0] == 401
    status, _, headers = practice.send("POST", "/api/login", {"password": SECRET})
    assert status == 200
    assert "HttpOnly" in headers["Set-Cookie"]
    assert "SameSite=Strict" in headers["Set-Cookie"]
    practice.cookie = headers["Set-Cookie"].split(";")[0]
    assert practice.get("/api/state", Host="my-phone.lan")[0] == 200


def test_answers_carry_protective_headers(client: Client) -> None:
    _, _, headers = client.send("GET", "/api/state")
    assert "default-src 'self'" in headers["Content-Security-Policy"]
    assert "frame-ancestors 'none'" in headers["Content-Security-Policy"]
    assert headers["X-Content-Type-Options"] == "nosniff"


def _config(client: Client) -> object:
    return client.get("/api/settings")[1]["values"]
