"""Who may use the interface.

- Without a password only this machine, and only under its local name. Checking the Host header
  stops a website from reaching the API through DNS rebinding.
- Any other address needs FXWRIGHT_WEB_PASSWORD.
- Every change needs a header that a foreign website cannot send, which stops CSRF.
"""

from __future__ import annotations

import hmac
import ipaddress
import secrets
import threading
import time
from collections.abc import Callable
from http.cookies import CookieError, SimpleCookie
from urllib.parse import urlsplit

PASSWORD = "FXWRIGHT_WEB_PASSWORD"  # noqa: S105 - the name of a variable, not its value
_COOKIE = "fxwright"
_LIFETIME = 30 * 86_400
_LOCAL_NAMES = {"localhost", "127.0.0.1", "::1"}


class Sessions:
    """Logins, kept in memory: restarting the interface logs everybody out."""

    def __init__(self, password: Callable[[], str | None]) -> None:
        self._password = password
        self._valid_until: dict[str, float] = {}
        self._guard = threading.Lock()

    def login(self, given: str) -> str | None:
        """The cookie of a new session, or None for a wrong password."""
        password = self._password()
        with self._guard:  # one attempt at a time keeps guessing slow
            if not password or not hmac.compare_digest(given.encode(), password.encode()):
                time.sleep(1)
                return None
            token = secrets.token_urlsafe(32)
            self._valid_until[token] = time.time() + _LIFETIME
        return f"{_COOKIE}={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age={_LIFETIME}"

    def allows(self, cookie: str) -> bool:
        if not self._password():
            return True
        try:
            morsel = SimpleCookie(cookie).get(_COOKIE)
        except CookieError:
            return False
        return morsel is not None and self._valid_until.get(morsel.value, 0) > time.time()

    def allows_host(self, host: str) -> bool:
        if self._password():
            return True
        try:
            return urlsplit(f"//{host}").hostname in _LOCAL_NAMES
        except ValueError:
            return False


def is_loopback(host: str) -> bool:
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False
