"""The file dialog of the operating system, for the person who sits at this computer.

A browser never tells a page the full path of a file. The dialog runs in a process of its own,
because it needs the main thread: `python -m fxwright.web.pick [first folder]`.
"""

from __future__ import annotations

import subprocess
import sys
import threading
from pathlib import Path

from fxwright.domain import FatalError
from fxwright.web.process import HIDDEN

_PATIENCE = 300
_open = threading.Lock()


def pick(start: str = "") -> str:
    """The chosen program, or an empty text when the dialog was cancelled."""
    folder = Path(start).parent if start else Path("C:/Program Files")
    if not _open.acquire(blocking=False):
        raise FatalError("The file window is already open. Look behind this one.")
    try:
        done = subprocess.run(  # noqa: S603 - fixed command, no shell
            [sys.executable, "-m", "fxwright.web.pick", str(folder if folder.is_dir() else "")],
            capture_output=True,
            creationflags=HIDDEN,
            timeout=_PATIENCE,
        )
    except subprocess.TimeoutExpired:
        return ""
    finally:
        _open.release()
    if done.returncode:
        raise FatalError("This computer cannot show a file window. Type the path instead.")
    return done.stdout.decode("utf-8").strip()


def main() -> None:
    from tkinter import Tk, filedialog

    root = Tk()
    root.withdraw()
    root.attributes("-topmost", True)  # otherwise it opens behind the browser
    kinds = [("MetaTrader 5", "terminal64.exe"), ("Program", "*.exe")]
    if sys.platform != "win32":
        kinds = [("*", "*")]
    chosen = filedialog.askopenfilename(
        parent=root, title="FXWright", initialdir=sys.argv[1] or None, filetypes=kinds
    )
    sys.stdout.buffer.write(str(Path(chosen) if chosen else "").encode("utf-8"))


if __name__ == "__main__":
    main()
