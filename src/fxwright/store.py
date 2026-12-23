"""The bot's memory in SQLite: a crashed bot resumes without duplicating orders."""

from __future__ import annotations

import contextlib
import json
import sqlite3
from collections.abc import Iterator
from dataclasses import asdict
from pathlib import Path
from typing import Any

from fxwright.brain.chance import Claim
from fxwright.brain.experience import Bet, Opinion
from fxwright.domain import Order, Signal

_SCHEMA = """
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders (
    tag TEXT PRIMARY KEY, symbol TEXT NOT NULL, strategy TEXT NOT NULL, side INTEGER NOT NULL,
    volume REAL NOT NULL, risk_money REAL NOT NULL,
    status TEXT NOT NULL,            -- sending | unknown | open | closed | failed
    ticket INTEGER, price REAL, created REAL NOT NULL, expires REAL,
    closed REAL, pnl REAL, message TEXT, sl REAL, tp REAL, exit_price REAL
);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status);
CREATE TABLE IF NOT EXISTS decisions (
    time REAL NOT NULL, symbol TEXT NOT NULL, outcome TEXT NOT NULL, reasons TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS decisions_time ON decisions(time);
CREATE TABLE IF NOT EXISTS opinions (
    id INTEGER PRIMARY KEY, time REAL NOT NULL, symbol TEXT NOT NULL, strategy TEXT NOT NULL,
    side INTEGER NOT NULL, price REAL NOT NULL, stop REAL NOT NULL, target REAL NOT NULL,
    expires REAL NOT NULL, voice TEXT NOT NULL, multiplier REAL NOT NULL, reason TEXT NOT NULL,
    r REAL                           -- result of the trade, once it is known
);
CREATE INDEX IF NOT EXISTS opinions_open ON opinions(symbol) WHERE r IS NULL;
CREATE TABLE IF NOT EXISTS thoughts (   -- everything a decision of the AI was made of
    id INTEGER PRIMARY KEY, time REAL NOT NULL, symbol TEXT NOT NULL, action TEXT NOT NULL,
    outcome TEXT NOT NULL, body TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS thoughts_time ON thoughts(time);
CREATE TABLE IF NOT EXISTS views (      -- what every agent would have done, and how it ended
    id INTEGER PRIMARY KEY, thought INTEGER NOT NULL, agent TEXT NOT NULL, time REAL NOT NULL,
    symbol TEXT NOT NULL, action TEXT NOT NULL, price REAL, stop REAL, target REAL, expires REAL,
    r REAL, chance REAL, settled REAL
);
CREATE INDEX IF NOT EXISTS views_open ON views(symbol) WHERE r IS NULL;
CREATE TABLE IF NOT EXISTS incidents (
    time REAL NOT NULL, kind TEXT NOT NULL, symbol TEXT NOT NULL, what TEXT NOT NULL,
    did TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS incidents_time ON incidents(time);
CREATE TABLE IF NOT EXISTS models (
    symbol TEXT NOT NULL, strategy TEXT NOT NULL, created REAL NOT NULL, body TEXT NOT NULL,
    PRIMARY KEY (symbol, strategy)
);
CREATE TABLE IF NOT EXISTS equity (
    time REAL PRIMARY KEY, equity REAL NOT NULL, balance REAL NOT NULL
);
"""


class Store:
    def __init__(self, path: Path | str) -> None:
        if path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self._db = sqlite3.connect(path, isolation_level=None, timeout=10)
        self._db.row_factory = sqlite3.Row
        self._db.execute("PRAGMA journal_mode=WAL")
        # FULL: the "sending" row must be on disk before the order leaves.
        self._db.execute("PRAGMA synchronous=FULL")
        self._db.executescript(_SCHEMA)
        self._add_missing_columns()

    def _add_missing_columns(self) -> None:
        """Databases from before these columns existed get them now."""
        added = {"orders": ("sl", "tp", "exit_price"), "views": ("chance", "settled")}
        for table, names in added.items():
            known = {row["name"] for row in self._db.execute(f"PRAGMA table_info({table})")}
            for name in names:
                if name not in known:
                    with contextlib.suppress(
                        sqlite3.OperationalError
                    ):  # another process was faster
                        self._db.execute(f"ALTER TABLE {table} ADD COLUMN {name} REAL")

    def close(self) -> None:
        self._db.close()

    # --- kv ---
    def get(self, key: str, default: Any = None) -> Any:
        row = self._db.execute("SELECT value FROM kv WHERE key=?", (key,)).fetchone()
        return default if row is None else json.loads(row["value"])

    def set(self, key: str, value: Any) -> None:
        self._db.execute(
            "INSERT INTO kv VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, json.dumps(value)),
        )

    def delete(self, key: str) -> None:
        self._db.execute("DELETE FROM kv WHERE key=?", (key,))

    @contextlib.contextmanager
    def turn(self) -> Iterator[None]:
        """Only one process at a time checks the limits and claims an order."""
        self._db.execute("BEGIN IMMEDIATE")
        try:
            yield
        finally:
            self._db.execute("COMMIT")

    # --- orders ---
    def claim(
        self, order: Order, signal: Signal, risk: float, now: float, expires: float | None
    ) -> bool:
        """Record intent BEFORE sending. False means this signal was already handled."""
        cur = self._db.execute(
            "INSERT OR IGNORE INTO orders(tag,symbol,strategy,side,volume,risk_money,status,"
            "created,expires,sl,tp) VALUES(?,?,?,?,?,?,'sending',?,?,?,?)",
            (
                order.tag,
                order.symbol,
                signal.strategy,
                order.side,
                order.volume,
                risk,
                now,
                expires,
                order.sl,
                order.tp,
            ),
        )
        return cur.rowcount == 1

    def adopt(self, tag: str, symbol: str, side: int, volume: float, ticket: int, t: float) -> None:
        self._db.execute(
            "INSERT OR REPLACE INTO orders(tag,symbol,strategy,side,volume,risk_money,status,"
            "ticket,created) VALUES(?,?,'(unknown)',?,?,0,'open',?,?)",
            (tag, symbol, side, volume, ticket, t),
        )

    def update_order(self, tag: str, **fields: Any) -> None:
        # Column names only ever come from this codebase, never from external input.
        columns = ",".join(f"{name}=?" for name in fields)
        self._db.execute(f"UPDATE orders SET {columns} WHERE tag=?", (*fields.values(), tag))

    def orders(self, *statuses: str) -> list[sqlite3.Row]:
        marks = ",".join("?" * len(statuses))
        return self._db.execute(
            f"SELECT * FROM orders WHERE status IN ({marks}) ORDER BY created", statuses
        ).fetchall()

    def opened_since(self, since: float) -> int:
        row = self._db.execute(
            "SELECT COUNT(*) FROM orders WHERE created>=? AND status!='failed'", (since,)
        ).fetchone()
        return int(row[0])

    def closed_since(self, since: float) -> list[sqlite3.Row]:
        return self._db.execute(
            "SELECT * FROM orders WHERE status='closed' AND closed>=? ORDER BY closed", (since,)
        ).fetchall()

    def recent_r(self, symbol: str, strategy: str, since: float, limit: int) -> list[float]:
        rows = self._db.execute(
            "SELECT pnl/risk_money AS r FROM orders WHERE status='closed' AND ? IN ('', symbol) "
            "AND strategy=? AND risk_money>0 AND closed>=? ORDER BY closed DESC LIMIT ?",
            (symbol, strategy, since, limit),
        ).fetchall()
        return [float(row["r"]) for row in rows]

    # --- decisions ---
    def log_decision(self, now: float, symbol: str, outcome: str, reasons: list[str]) -> None:
        self._db.execute(
            "INSERT INTO decisions VALUES(?,?,?,?)", (now, symbol, outcome, json.dumps(reasons))
        )

    def decisions(self, limit: int, symbol: str = "", outcome: str = "") -> list[sqlite3.Row]:
        return self._db.execute(
            "SELECT * FROM decisions WHERE ?1 IN ('', symbol) AND ?2 IN ('', outcome) "
            "ORDER BY time DESC LIMIT ?3",
            (symbol, outcome, limit),
        ).fetchall()

    def reasons_at(self, symbol: str, when: float) -> list[str]:
        """Why a trade was opened: the decision written right after it."""
        row = self._db.execute(
            "SELECT reasons FROM decisions WHERE symbol=? AND time BETWEEN ? AND ? "
            "ORDER BY ABS(time-?) LIMIT 1",
            (symbol, when - 120, when + 120, when),
        ).fetchone()
        return list(json.loads(row["reasons"])) if row else []

    # --- the thoughts of the team, and what became of them ---
    def log_thought(
        self, now: float, symbol: str, action: str, outcome: str, body: dict[str, Any]
    ) -> int:
        row = self._db.execute(
            "INSERT INTO thoughts(time, symbol, action, outcome, body) VALUES(?,?,?,?,?)",
            (now, symbol, action, outcome, json.dumps(body, ensure_ascii=False)),
        )
        return int(row.lastrowid or 0)

    def thoughts(self, limit: int, symbol: str = "") -> list[sqlite3.Row]:
        return self._db.execute(
            "SELECT id, time, symbol, action, outcome FROM thoughts WHERE ?1 IN ('', symbol) "
            "ORDER BY time DESC, id DESC LIMIT ?2",
            (symbol, limit),
        ).fetchall()

    def thought(self, id: int) -> dict[str, Any] | None:
        row = self._db.execute("SELECT * FROM thoughts WHERE id=?", (id,)).fetchone()
        return {**dict(row), "body": json.loads(row["body"])} if row else None

    def thought_at(self, symbol: str, when: float) -> dict[str, Any] | None:
        row = self._db.execute(
            "SELECT id FROM thoughts WHERE symbol=? AND time BETWEEN ? AND ? "
            "ORDER BY ABS(time-?) LIMIT 1",
            (symbol, when - 120, when + 120, when),
        ).fetchone()
        return self.thought(row["id"]) if row else None

    def change_thought(self, id: int, **fields: Any) -> None:
        """Add something that was found out later, such as the measured influence."""
        found = self.thought(id)
        if found:
            body = json.dumps({**found["body"], **fields}, ensure_ascii=False)
            self._db.execute("UPDATE thoughts SET body=? WHERE id=?", (body, id))

    def log_view(
        self, thought: int, agent: str, symbol: str, action: str, bet: Bet, chance: float = 0
    ) -> None:
        is_trade = action in ("buy", "sell")
        self._db.execute(
            "INSERT INTO views(thought, agent, time, symbol, action, price, stop, target, expires, "
            "r, chance) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            (
                *(thought, agent, bet.opened, symbol, action, bet.price, bet.stop, bet.target),
                *(bet.expires, None if is_trade else 0.0, chance or None),
            ),
        )

    def open_views(self, symbol: str) -> list[tuple[int, Bet]]:
        rows = self._db.execute("SELECT * FROM views WHERE symbol=? AND r IS NULL", (symbol,))
        return [
            (
                row["id"],
                Bet(
                    1 if row["action"] == "buy" else -1,
                    *(row["price"], row["stop"], row["target"], row["time"], row["expires"]),
                ),
            )
            for row in rows.fetchall()
        ]

    def has_open_view(self, agent: str, symbol: str) -> bool:
        row = self._db.execute(
            "SELECT 1 FROM views WHERE agent=? AND symbol=? AND r IS NULL LIMIT 1", (agent, symbol)
        ).fetchone()
        return row is not None

    def settle_view(self, id: int, r: float, now: float) -> None:
        self._db.execute("UPDATE views SET r=?, settled=? WHERE id=?", (r, now, id))

    def claims(self, agent: str) -> list[Claim]:
        """The settled views of an agent that named a chance."""
        rows = self._db.execute(
            "SELECT * FROM views WHERE agent=? AND r IS NOT NULL AND chance>0 AND price!=stop "
            "AND target!=price ORDER BY time, id",
            (agent,),
        )
        return [
            Claim(
                row["symbol"],
                row["time"],
                row["settled"] or row["expires"],
                row["chance"],
                abs(row["target"] - row["price"]) / abs(row["price"] - row["stop"]),
                row["r"],
            )
            for row in rows
        ]

    def views(self, agent: str = "", since: float = 0, thought: int = 0) -> list[sqlite3.Row]:
        return self._db.execute(
            "SELECT * FROM views WHERE ?1 IN ('', agent) AND time>=?2 AND ?3 IN (0, thought) "
            "ORDER BY time, id",
            (agent, since, thought),
        ).fetchall()

    def voters(self) -> list[str]:
        """Everybody whose views were written down: agents, strategies, positions closed early."""
        rows = self._db.execute("SELECT DISTINCT agent FROM views ORDER BY agent")
        return [str(row["agent"]) for row in rows]

    def log_incident(self, now: float, kind: str, symbol: str, what: str, did: str) -> None:
        self._db.execute("INSERT INTO incidents VALUES(?,?,?,?,?)", (now, kind, symbol, what, did))

    def incidents(self, limit: int, since: float = 0) -> list[sqlite3.Row]:
        return self._db.execute(
            "SELECT * FROM incidents WHERE time>=? ORDER BY time DESC, rowid DESC LIMIT ?",
            (since, limit),
        ).fetchall()

    # --- opinions of the advisors, and what became of them ---
    def log_opinions(self, symbol: str, strategy: str, bet: Bet, said: list[Opinion]) -> None:
        self._db.executemany(
            "INSERT INTO opinions(time, symbol, strategy, side, price, stop, target, expires, "
            "voice, multiplier, reason) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            [
                (
                    *(bet.opened, symbol, strategy, bet.side, bet.price, bet.stop, bet.target),
                    *(bet.expires, one.voice, one.multiplier, one.reason),
                )
                for one in said
            ],
        )

    def open_opinions(self, symbol: str) -> list[tuple[int, Bet]]:
        rows = self._db.execute(
            "SELECT * FROM opinions WHERE symbol=? AND r IS NULL", (symbol,)
        ).fetchall()
        return [
            (
                row["id"],
                Bet(
                    row["side"],
                    row["price"],
                    row["stop"],
                    row["target"],
                    row["time"],
                    row["expires"],
                ),
            )
            for row in rows
        ]

    def settle_opinion(self, id: int, r: float) -> None:
        self._db.execute("UPDATE opinions SET r=? WHERE id=?", (r, id))

    def voices(self) -> dict[str, list[tuple[float, float]]]:
        """Settled opinions by voice, as (multiplier, result in R)."""
        found: dict[str, list[tuple[float, float]]] = {}
        for row in self._db.execute(
            "SELECT voice, multiplier, r FROM opinions WHERE r IS NOT NULL ORDER BY time"
        ):
            found.setdefault(row["voice"], []).append((row["multiplier"], row["r"]))
        return found

    def count(self, table: str) -> int:
        return int(self._db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])

    def forget(self, tables: tuple[str, ...], keys: tuple[str, ...]) -> None:
        """Names only ever come from this codebase. A key may end in `*`."""
        for table in tables:
            self._db.execute(f"DELETE FROM {table}")
        for key in keys:
            self._db.execute("DELETE FROM kv WHERE key GLOB ?", (key,))

    def prune(self, before: float) -> None:
        for table in ("decisions", "thoughts", "incidents"):
            self._db.execute(f"DELETE FROM {table} WHERE time<?", (before,))

    # --- equity curve ---
    def log_equity(self, now: float, equity: float, balance: float) -> None:
        self._db.execute("INSERT OR REPLACE INTO equity VALUES(?,?,?)", (now, equity, balance))

    def equity(self, since: float) -> list[tuple[float, float, float]]:
        rows = self._db.execute("SELECT * FROM equity WHERE time>=? ORDER BY time", (since,))
        return [(row["time"], row["equity"], row["balance"]) for row in rows]

    # --- models ---
    def save_model(self, model: Any) -> None:
        body = asdict(model)
        self._db.execute(
            "INSERT OR REPLACE INTO models VALUES(?,?,?,?)",
            (model.symbol, model.strategy, model.created, json.dumps(body)),
        )

    def models(self) -> list[dict[str, Any]]:
        rows = self._db.execute("SELECT body FROM models ORDER BY symbol, strategy").fetchall()
        return [json.loads(row["body"]) for row in rows]
