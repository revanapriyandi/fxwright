"""Write config.yaml and .env from the web interface. Secrets go in, but never come back out."""

from __future__ import annotations

import os
import re
import shutil
import sys
from dataclasses import asdict
from pathlib import Path
from typing import Any

import yaml
from pydantic import ValidationError

from fxwright.ai import PROVIDERS, Keys, Provider, codex_model
from fxwright.brain.strategies import STRATEGIES
from fxwright.config import (
    RISK_PROFILES,
    Config,
    MarketConfig,
    add_secrets,
    read_config,
    read_env,
)
from fxwright.config.schema import CLAUDE_MODEL
from fxwright.domain import FatalError
from fxwright.files import read, write
from fxwright.packages import installed
from fxwright.web.inputs import Invalid, problem

AI_KEYS = [provider.key for provider in PROVIDERS.values() if provider.key]
SECRETS = (
    "FXWRIGHT_MT5_LOGIN",
    "FXWRIGHT_MT5_PASSWORD",
    "FXWRIGHT_TELEGRAM_TOKEN",
    "FXWRIGHT_TELEGRAM_CHAT_ID",
    *AI_KEYS,
    "TYPESAFE_API_KEY",
    "AI_GATEWAY_API_KEY",
    "FXWRIGHT_WEB_PASSWORD",
)
_DATA_DIRS = {"practice": "data/practice", "demo": "data", "live": "data/live"}
_AUTOSTART_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"


def validate(raw: Any) -> Config:
    try:
        return Config.model_validate(raw)
    except ValidationError as exc:
        raise Invalid(
            [
                {
                    "path": ".".join(str(part) for part in e["loc"]),
                    "message": e["msg"].removeprefix("Value error, "),
                }
                for e in exc.errors()
            ]
        ) from exc


def _is_known(name: str) -> bool:
    """A second account of an AI provider keeps its key under the same name with a number."""
    return name in SECRETS or bool(re.fullmatch(rf"({'|'.join(AI_KEYS)})_[2-9]", name))


def clean_secrets(raw: Any) -> dict[str, str]:
    if not isinstance(raw, dict) or not all(map(_is_known, raw)):
        raise problem("secrets", "unknown secret")
    values = {key: str(value).strip() for key, value in raw.items()}
    for key, value in values.items():
        if any(ord(c) < 32 for c in value):
            raise problem(key, "must be a single line")
    login, password = values.get("FXWRIGHT_MT5_LOGIN"), values.get("FXWRIGHT_WEB_PASSWORD")
    if login and not login.isdigit():
        raise problem("FXWRIGHT_MT5_LOGIN", "the login is a number")
    if password and len(password) < 12:
        raise problem("FXWRIGHT_WEB_PASSWORD", "use at least 12 characters")
    return values


def save(path: Path, raw: Any, secrets: Any) -> Config:
    """Validate everything first, then replace both files atomically, keeping one backup."""
    config, new = validate(raw), clean_secrets(secrets or {})
    old = _current(path)
    # Plugins are code, so adding one takes access to the machine, not just to this page.
    if config.plugins != (old.plugins if old else []):
        raise problem("plugins", "can only be changed in config.yaml itself")
    # Practice, demo and live results must never mix, so each kind has its own folder.
    stored = _stored(path, "data_dir")
    if stored is None or stored in _DATA_DIRS.values():
        kind = "practice" if config.broker.type == "practice" else config.mode
        stored = _DATA_DIRS[kind]

    body = {"mode": config.mode, **config.model_dump(mode="json", exclude_defaults=True)}
    body["data_dir"] = stored
    body.pop("playbook_dir", None)  # like the plugins, this folder is only changed in the file
    if folder := _stored(path, "playbook_dir"):
        body["playbook_dir"] = folder
    if path.exists():
        shutil.copyfile(path, path.with_suffix(".yaml.bak"))
    text = "# Written by the FXWright web interface. Editing by hand is fine.\n"
    write(path, text + yaml.safe_dump(body, sort_keys=False, allow_unicode=True))
    if new:
        add_secrets(path.parent / ".env", new)
    return read_config(path)


def _current(path: Path) -> Config | None:
    try:
        return read_config(path)
    except FatalError:  # missing or broken: the new file replaces it
        return None


def _stored(path: Path, name: str) -> str | None:
    try:
        return str(yaml.safe_load(read(path))[name])
    except (OSError, yaml.YAMLError, KeyError, TypeError):
        return None


def describe(path: Path, config: Config | None) -> dict[str, Any]:
    """Everything the setup and settings screens need. Secrets only as set or not set."""
    known = {**read_env(path.parent / ".env"), **os.environ}
    blank = Config(markets=[MarketConfig(symbol="EURUSD", strategies=list(STRATEGIES))])
    folder = config.data_dir if config else path.parent.resolve() / "data"
    return {
        "configured": config is not None,
        "path": str(path),
        "values": (config or blank).model_dump(mode="json"),
        "schema": Config.model_json_schema(),
        "secrets": {name: bool(known.get(name)) for name in {*SECRETS, *filter(_is_known, known)}},
        "strategies": list(STRATEGIES),
        "profiles": RISK_PROFILES,
        "autostart": autostart(path),
        "packages": installed(),
        "ai": [_describe_ai(one, Keys(known.get, folder)) for one in PROVIDERS.values()],
    }


def _describe_ai(one: Provider, keys: Keys) -> dict[str, Any]:
    first = CLAUDE_MODEL if one.id == "claude" else ""
    if one.id == "codex":
        first = next((model["id"] for model in codex_model.models()), "")
    return {**asdict(one), "accounts": keys.accounts(one.id), "first": first}


# --- start with the computer ---
def autostart(path: Path, enable: bool | None = None) -> bool | None:
    """Read or change the Windows logon entry. None on platforms without one."""
    if sys.platform != "win32":
        return None
    import winreg

    python = Path(sys.executable).with_name("pythonw.exe")
    command = f'"{python}" -m fxwright --config "{path}" web --no-browser'
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, _AUTOSTART_KEY) as key:
        if enable:
            winreg.SetValueEx(key, "FXWright", 0, winreg.REG_SZ, command)
        try:
            current = winreg.QueryValueEx(key, "FXWright")[0]
        except FileNotFoundError:
            return False
        if enable is False:
            winreg.DeleteValue(key, "FXWright")
            return False
        return bool(current == command)
