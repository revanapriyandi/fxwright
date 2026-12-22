"""Open the interface: `fxwright web`."""

from __future__ import annotations

import json
import sys
import threading
import urllib.request
import webbrowser
from http.server import ThreadingHTTPServer
from pathlib import Path

from fxwright.domain import FatalError
from fxwright.web.app import App
from fxwright.web.auth import PASSWORD, is_loopback
from fxwright.web.handler import Handler


class Server(ThreadingHTTPServer):
    daemon_threads = True
    # On Windows this option would let a second copy share the port.
    allow_reuse_address = sys.platform != "win32"

    def __init__(self, config_path: Path, host: str = "127.0.0.1", port: int = 8787) -> None:
        self.app = App(config_path)
        if not is_loopback(host) and not self.app.secret(PASSWORD):
            raise FatalError(
                f"Listening on {host} lets other devices in. Set a password first, in the web "
                f"interface or as {PASSWORD} in {config_path.parent / '.env'}."
            )
        super().__init__((host, port), Handler)


def _is_open(url: str) -> bool:
    try:
        with urllib.request.urlopen(f"{url}/api/ping", timeout=2) as answer:
            return bool(json.load(answer).get("app") == "fxwright")
    except (OSError, ValueError):
        return False


def _listen(config_path: Path, host: str, port: int) -> Server:
    try:
        server = Server(config_path, host, port)
    except OSError as exc:
        raise FatalError(f"Port {port} is in use. Choose another with --port.") from exc
    for watch in (server.app.bot.watch, server.app.alerts.watch, server.app.agent.watch):
        threading.Thread(target=watch, daemon=True).start()
    return server


def serve(config_path: Path, host: str, port: int, browser: bool) -> int:
    name = "127.0.0.1" if host in ("0.0.0.0", "localhost") else host  # noqa: S104
    url = f"http://{name}:{port}"
    server = None if _is_open(url) else _listen(config_path, host, port)
    print(f"FXWright is open at {url}", flush=True)
    if browser:
        webbrowser.open(url)
    if server:
        print("Press Ctrl+C to close it. A bot that is running keeps running.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            server.server_close()
    return 0
