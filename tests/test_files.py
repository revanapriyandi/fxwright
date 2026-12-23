"""Files that several processes share. Windows refuses to swap a file somebody is reading."""

from __future__ import annotations

import threading
from pathlib import Path

from fxwright.files import read, write


def test_a_reader_neither_blocks_a_writer_nor_sees_half_a_file(tmp_path: Path) -> None:
    file, seen, is_done = tmp_path / "shared.json", [], threading.Event()
    write(file, "0" * 5_000)

    def look() -> None:
        while not is_done.is_set():
            seen.append(read(file))

    readers = [threading.Thread(target=look) for _ in range(2)]
    for reader in readers:
        reader.start()
    try:
        for number in range(300):
            write(file, str(number % 10) * 5_000)
    finally:
        is_done.set()
        for reader in readers:
            reader.join()
    assert file.read_text() == "9" * 5_000
    assert seen
    assert all(len(text) == 5_000 and len(set(text)) == 1 for text in seen)


def test_a_writer_waits_for_a_file_that_is_open(tmp_path: Path) -> None:
    file = tmp_path / "config.yaml"
    write(file, "old")
    is_open, held = threading.Event(), threading.Event()

    def hold() -> None:
        with file.open():
            is_open.set()
            held.wait(0.1)

    holder = threading.Thread(target=hold)
    holder.start()
    is_open.wait()
    write(file, "new")
    holder.join()
    assert file.read_text() == "new"


def test_many_may_write_at_once(tmp_path: Path) -> None:
    from concurrent.futures import ThreadPoolExecutor

    path = tmp_path / "shared.json"
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda n: write(path, f"{n}" * 500), range(8)))
    assert len(set(read(path))) == 1  # one of them as a whole, not a mixture
    assert [one.name for one in tmp_path.iterdir()] == ["shared.json"]
