"""Read config.yaml and .env."""

from __future__ import annotations

import importlib
import os
from pathlib import Path
from typing import Any

import yaml
from pydantic import (
    ValidationError,
)

from fxwright.config.schema import Config
from fxwright.domain import FatalError
from fxwright.files import read, write


def read_env(path: Path) -> dict[str, str]:
    """Parse a simple .env file."""
    if not path.exists():
        return {}
    pairs = {}
    for raw in read(path).splitlines():
        line = raw.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            pairs[key.strip()] = value.strip()
    return pairs


def load_env(path: Path) -> None:
    """Variables already in the environment win."""
    for key, value in read_env(path).items():
        os.environ.setdefault(key, value)


def read_config(path: Path) -> Config:
    """Parse and validate the file, without touching the environment or loading plugins."""
    if not path.exists():
        raise FatalError(f"{path} not found. Run `fxwright web` or `fxwright init` first.")
    try:
        raw: Any = yaml.safe_load(read(path)) or {}
        config = Config.model_validate(raw)
    except (yaml.YAMLError, ValidationError) as exc:
        raise FatalError(f"Invalid configuration in {path}:\n{exc}") from exc
    root = path.parent.resolve()  # an absolute folder in the file stays as it is
    folders = {name: root / getattr(config, name) for name in ("data_dir", "playbook_dir")}
    return config.model_copy(update=folders)


def load_config(path: Path) -> Config:
    config = read_config(path)
    load_env(path.parent / ".env")
    for module in config.plugins:
        importlib.import_module(module)
    return config


def add_secrets(env: Path, new: dict[str, str]) -> None:
    """An empty value removes a secret."""
    merged = {k: v for k, v in {**read_env(env), **new}.items() if v}
    write(env, "".join(f"{k}={v}\n" for k, v in merged.items()), mode=0o600)
