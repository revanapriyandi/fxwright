"""Notifications: always to the log, optionally to Telegram. Never allowed to stop trading."""

from __future__ import annotations

import json
import logging
import os
import time
import urllib.request
import uuid
from pathlib import Path

log = logging.getLogger(__name__)
_REPEAT_SECONDS = 6 * 3600


class Notifier:
    def __init__(self, token: str | None = None, chat: str | None = None) -> None:
        self._token = token or os.environ.get("FXWRIGHT_TELEGRAM_TOKEN")
        self._chat = chat or os.environ.get("FXWRIGHT_TELEGRAM_CHAT_ID")
        self._sent: dict[str, float] = {}

    def __call__(self, message: str, image: Path | None = None) -> None:
        now = time.monotonic()
        if now - self._sent.get(message, -_REPEAT_SECONDS) < _REPEAT_SECONDS:
            return
        self._sent = {m: t for m, t in self._sent.items() if now - t < _REPEAT_SECONDS}
        self._sent[message] = now
        log.info(message)
        if not (self._token and self._chat):
            return
        try:
            if image is None:
                self.send(message)
            else:
                boundary = uuid.uuid4().hex
                fields = {"chat_id": self._chat, "caption": message[:1000]}
                head = "".join(
                    f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'
                    for k, v in fields.items()
                )
                head += (
                    f'--{boundary}\r\nContent-Disposition: form-data; name="photo"; '
                    f'filename="chart.png"\r\nContent-Type: image/png\r\n\r\n'
                )
                body = head.encode() + image.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
                self._post("sendPhoto", body, f"multipart/form-data; boundary={boundary}")
        except OSError as exc:  # type only: the exception text may contain the token URL
            log.warning("Telegram notification failed: %s", type(exc).__name__)

    def send(self, message: str) -> None:
        """Send now and let failures through."""
        body = json.dumps({"chat_id": self._chat, "text": message[:4000]}).encode()
        self._post("sendMessage", body, "application/json")

    def _post(self, method: str, body: bytes, content_type: str) -> None:
        url = f"https://api.telegram.org/bot{self._token}/{method}"
        request = urllib.request.Request(url, data=body, headers={"Content-Type": content_type})
        urllib.request.urlopen(request, timeout=15).close()
