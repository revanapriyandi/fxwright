"""Checking what arrives from the browser."""

from __future__ import annotations

import json
import math
from collections.abc import Mapping
from typing import Any


class Invalid(ValueError):
    """The owner's input was rejected. Carries one entry per field."""

    def __init__(self, errors: list[dict[str, str]]) -> None:
        super().__init__("invalid input")
        self.errors = errors


def problem(path: str, message: str) -> Invalid:
    return Invalid([{"path": path, "message": message}])


def number(source: Mapping[str, Any], key: str, default: float | None = None) -> float:
    try:
        value = float(source.get(key, default))
    except (TypeError, ValueError) as exc:
        raise problem(key, "must be a number") from exc
    if not math.isfinite(value):
        raise problem(key, "must be a number")
    return value


def json_object(raw: bytes) -> dict[str, Any]:
    try:
        body = json.loads(raw or b"{}")
    except ValueError as exc:
        raise problem("body", "not valid JSON") from exc
    if not isinstance(body, dict):
        raise problem("body", "expected an object")
    return body
