from __future__ import annotations

import json
import sys

import pytest
import yaml

from .conftest import PRACTICE, Client


def test_the_first_visit_leads_to_a_saved_configuration(client: Client) -> None:
    assert client.get("/api/state")[1]["configured"] is False
    status, saved = client.post("/api/settings", {"config": PRACTICE})
    assert (status, saved["configured"]) == (200, True)
    state = client.get("/api/state")[1]
    assert state["status"]["practice"] is True
    assert state["status"]["bot"]["running"] is False


def test_secrets_go_in_but_never_come_out(practice: Client) -> None:
    config = practice.get("/api/settings")[1]["values"]
    secrets = {"FXWRIGHT_MT5_LOGIN": "123", "FXWRIGHT_MT5_PASSWORD": "s3cret-value"}
    status, answer = practice.post("/api/settings", {"config": config, "secrets": secrets})
    assert status == 200
    assert answer["secrets"]["FXWRIGHT_MT5_PASSWORD"] is True
    assert "s3cret-value" not in json.dumps(answer)
    assert "s3cret-value" not in (practice.folder / "config.yaml").read_text()
    assert "s3cret-value" in (practice.folder / ".env").read_text()

    practice.post("/api/settings", {"config": config, "secrets": {"FXWRIGHT_MT5_PASSWORD": ""}})
    kept = (practice.folder / ".env").read_text()
    assert "s3cret-value" not in kept
    assert "FXWRIGHT_MT5_LOGIN=123" in kept


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"risk": {"max_daily_loss_pct": 99}}, "risk.max_daily_loss_pct"),
        ({"risk": {"day_timezone": "Mars"}}, "risk.day_timezone"),
        ({"plugins": ["evil"]}, "plugins"),
        ({"mode": "live"}, ""),
        ({"surprise": 1}, "surprise"),
    ],
)
def test_bad_values_name_their_field_and_change_nothing(
    practice: Client, change: dict[str, object], field: str
) -> None:
    before = (practice.folder / "config.yaml").read_bytes()
    status, answer = practice.post("/api/settings", {"config": {**PRACTICE, **change}})
    assert status == 422
    assert field in [error["path"] for error in answer["fields"]]
    assert (practice.folder / "config.yaml").read_bytes() == before


@pytest.mark.parametrize(
    "secrets",
    [
        {"FXWRIGHT_TELEGRAM_TOKEN": "a\nFXWRIGHT_WEB_PASSWORD=x"},
        {"PATH": "C:/evil"},
        {"FXWRIGHT_WEB_PASSWORD": "short"},
    ],
)
def test_bad_secrets_are_refused(practice: Client, secrets: dict[str, str]) -> None:
    assert practice.post("/api/settings", {"config": PRACTICE, "secrets": secrets})[0] == 422
    assert not (practice.folder / ".env").exists()


def test_each_kind_of_account_has_its_own_folder(practice: Client) -> None:
    def folder(**change: object) -> str:
        config = {**practice.get("/api/settings")[1]["values"], **change}
        assert practice.post("/api/settings", {"config": config})[0] == 200
        return str(yaml.safe_load((practice.folder / "config.yaml").read_text())["data_dir"])

    assert folder() == "data/practice"
    assert folder(broker={"type": "mt5"}) == "data"
    assert folder(mode="live", accept_live_risk=True) == "data/live"


def test_a_broken_file_is_reported_and_can_be_replaced(practice: Client) -> None:
    (practice.folder / "config.yaml").write_text("markets: 5")
    assert "Invalid configuration" in practice.get("/api/state")[1]["problem"]
    assert practice.post("/api/settings", {"config": PRACTICE})[0] == 200
    assert practice.get("/api/state")[1]["problem"] is None


@pytest.mark.skipif(sys.platform != "win32", reason="Windows only")
def test_start_with_windows_can_be_switched(
    practice: Client, monkeypatch: pytest.MonkeyPatch
) -> None:
    import winreg

    key = r"Software\FXWrightTest"
    monkeypatch.setattr("fxwright.web.settings._AUTOSTART_KEY", key)
    try:
        assert practice.post("/api/autostart", {"enable": True})[1] == {"autostart": True}
        assert practice.get("/api/settings")[1]["autostart"] is True
        assert practice.post("/api/autostart", {"enable": False})[1] == {"autostart": False}
    finally:
        winreg.DeleteKey(winreg.HKEY_CURRENT_USER, key)
