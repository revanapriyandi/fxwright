from __future__ import annotations

import json
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from fxwright.brain.advisors import (
    LLMAdvisor,
    NewsAdvisor,
    ShockAdvisor,
    TurmoilAdvisor,
    World,
)
from fxwright.brokers.sim import SimBroker
from fxwright.config import CostConfig, NewsConfig, TurmoilConfig
from fxwright.data.context import GlobalContext
from fxwright.data.history import History
from fxwright.data.news import Calendar, Headlines, _clean
from fxwright.data.web import fetch
from fxwright.domain import Bars, BrokerError, FatalError, Signal
from fxwright.synthetic import synthetic_market

BARS = synthetic_market(300).bars

NOW = 1_767_700_800.0  # 2026-01-06 12:00 UTC
EVENTS = [
    {"title": "CPI", "country": "USD", "date": "2026-01-06T07:20:00-05:00", "impact": "High"},
    {"title": "Sentiment", "country": "EUR", "date": "2026-01-06T07:10:00-05:00", "impact": "Low"},
]


def signal(symbol: str) -> Signal:
    return Signal("s", symbol, 1, 0.01, 0.01, 24)


def broken(url: str) -> bytes:
    raise OSError("offline")


class LimitedBroker(SimBroker):
    """Refuses requests above `most` and only remembers the last `memory` bars."""

    most = memory = 10**9

    def __init__(self) -> None:
        super().__init__({"EURUSD": synthetic_market(3_000)}, CostConfig(), 0)
        self.requested: list[int] = []

    def bars(self, symbol: str, timeframe: str, count: int) -> Bars:
        self.requested.append(count)
        if count > self.most:
            raise BrokerError("too many bars")
        return super().bars(symbol, timeframe, min(count, self.memory))


# --- history ---
def test_archive_grows_and_outlives_the_broker(tmp_path: Path) -> None:
    broker, history = LimitedBroker(), History(tmp_path / "h.db", "a")
    times = broker.timeline()
    broker.set_time(times[2_000])
    assert len(history.update(broker, "EURUSD", "H1", 5).bars) == 2_000
    broker.set_time(times[2_500])
    broker.memory = 800
    assert len(history.update(broker, "EURUSD", "H1", 5).bars) == 2_500
    assert broker.requested[-1] < 1_000  # only what is new
    assert len(History(tmp_path / "h.db", "another broker").load("EURUSD", "H1")) == 0


def test_backfill_asks_for_less_when_the_broker_refuses() -> None:
    broker = LimitedBroker()
    broker.set_time(broker.timeline()[-1])
    broker.most = 2_000
    assert len(History(":memory:", "a").update(broker, "EURUSD", "H1", 5).bars) > 1_000


def test_csv_import_checks_prices(tmp_path: Path) -> None:
    history, path = History(":memory:", "a"), tmp_path / "x.csv"
    path.write_text("time,open,high,low,close\n2026-01-06T12:00,1.1,1.2,1.0,1.15\n")
    assert history.import_csv("EURUSD", "H1", path) == 1
    assert history.load("EURUSD", "H1").time.tolist() == [int(NOW)]
    path.write_text("time,open,high,low,close\n2026-01-06T12:00,1.1,1.0,1.0,1.15\n")
    with pytest.raises(FatalError, match="impossible prices"):
        history.import_csv("EURUSD", "H1", path)


# --- context and news ---
def test_context_survives_an_outage_from_cache(tmp_path: Path) -> None:
    csv = b"observation_date,X\n2026-01-01,.\n2026-01-02,31\n2026-01-05,32\n"
    first = GlobalContext(tmp_path / "c.json", lambda url: csv)
    first.refresh(NOW)
    assert first.table.vix_at(NOW + 86_400) == 32
    again = GlobalContext(tmp_path / "c.json", broken)
    again.refresh(NOW)
    assert again.table.vix_at(NOW + 86_400) == 32


def test_news_blocks_only_the_currencies_involved() -> None:
    calendar = Calendar("u", download=lambda url: json.dumps(EVENTS).encode())
    advisor = NewsAdvisor(NewsConfig(style="avoid"), calendar)
    assert advisor.review(signal("XAUUSD"), NOW, BARS).multiplier == 0
    assert advisor.review(signal("EURGBP"), NOW, BARS).multiplier == 1
    assert advisor.review(signal("EURUSD"), NOW + 3600, BARS).multiplier == 1


@pytest.mark.parametrize(("on_error", "expected"), [("block", 0), ("allow", 1)])
def test_missing_calendar_follows_the_configuration(on_error: str, expected: float) -> None:
    config = NewsConfig.model_validate({"on_error": on_error, "style": "avoid"})
    assert (
        NewsAdvisor(config, Calendar("u", download=broken)).review(signal("EURUSD"), NOW, BARS)[0]
        == expected
    )


def test_news_changes_size_and_timing_instead_of_stopping() -> None:
    calendar = Calendar("u", download=lambda url: json.dumps(EVENTS).encode())
    advisor = NewsAdvisor(NewsConfig(), calendar)

    def share(minutes_after: float, bar_closed_minutes_ago: float) -> float:
        now = NOW + 20 * 60 + minutes_after * 60  # the release is at 12:20 UTC
        close = now - bar_closed_minutes_ago * 60
        bars = BARS[-60:]
        times = (np.arange(60) - 60) * 3600 + int(close)
        return advisor.review(signal("EURUSD"), now, replace(bars, time=times)).multiplier

    assert share(-30, 1) == 0.5  # ahead, within one bar
    assert share(10, 15) == 0  # out, but no full bar has seen it yet
    assert share(20, 5) == 0.5  # the bar with the release has closed
    assert share(180, 1) == 1
    lost = NewsAdvisor(NewsConfig(), Calendar("u", download=broken))
    assert lost.review(signal("EURUSD"), NOW, BARS).multiplier == 0.5


@pytest.mark.parametrize(("size", "expected"), [(1, 1), (3, 0.5), (8, 0)])
def test_after_a_jump_the_next_trade_is_smaller_or_waits(size: float, expected: float) -> None:
    usual = float(np.median(BARS.high[-100:] - BARS.low[-100:]))
    high = BARS.high.copy()
    high[-1] = BARS.low[-1] + size * usual
    bars = replace(BARS, high=high)
    assert ShockAdvisor().review(signal("EURUSD"), NOW, bars).multiplier == expected


def test_headlines_lose_invisible_and_look_alike_letters() -> None:
    assert _clean("F\u200bed \uff23uts\u202e") == "Fed Cuts"


@pytest.mark.parametrize(("vix", "expected"), [(None, 1), (15, 1), (33, 0.5), (60, 0)])
def test_turmoil(vix: float | None, expected: float) -> None:
    advisor = TurmoilAdvisor(TurmoilConfig(), lambda now: vix)
    assert advisor.review(signal("EURUSD"), NOW, BARS).multiplier == expected


class FakeModel:
    def __init__(self, action: str | None) -> None:
        self._action, self.asked = action, ""

    def fill(self, system: str, text: str, shape: Any) -> Any:
        self.asked = text
        if self._action == "crash":
            raise FatalError("no answer")
        return shape(action=self._action, reason="because") if self._action else None


@pytest.mark.parametrize(
    ("action", "expected"),
    [("proceed", 1), ("reduce", 0.5), ("skip", 0), ("crash", 1), (None, 1)],
)
def test_llm_can_only_shrink_and_never_breaks_trading(action: str | None, expected: float) -> None:
    model: Any = FakeModel(action)
    rss = b"<rss><channel><item><title>Rates held</title><pubDate>Tue, 06 Jan 2026 10:00:00 GMT"
    rss += b"</pubDate></item></channel></rss>"
    world = World(
        Calendar("u", download=broken), Headlines(["u"], lambda url: rss), lambda now: 20.0
    )
    advisor = LLMAdvisor(world, lambda: model)
    assert advisor.review(signal("EURUSD"), NOW, BARS).multiplier == expected
    assert "Rates held" in model.asked


def test_only_https_is_fetched() -> None:
    with pytest.raises(ValueError, match="https"):
        fetch("file:///etc/passwd")


def test_the_calendar_file_saves_downloads(tmp_path: Path) -> None:
    """The provider blocks clients that download too often, which would stop all trading."""
    calls: list[str] = []

    def download(url: str) -> bytes:
        calls.append(url)
        return json.dumps(EVENTS).encode()

    file = tmp_path / "calendar.json"
    Calendar("u", file, download).refresh(NOW)
    second = Calendar("u", file, download)
    second.refresh(NOW + 60)
    assert second.available(NOW + 60)
    assert second.between("EURUSD", NOW - 1e6, NOW + 1e6)
    assert calls == ["u"]
    file.write_text("not json")
    Calendar("u", file, download).refresh(NOW)
    assert calls == ["u", "u"]


def test_forecasts_are_kept_as_they_were_before_the_release(tmp_path: Path) -> None:
    """Nobody can fetch them later, and a forecast changed after the release would be hindsight."""
    told = [dict(row) for row in EVENTS]
    when = datetime.fromisoformat(EVENTS[0]["date"]).timestamp()
    calendar = Calendar("u", tmp_path / "calendar.json", lambda url: json.dumps(told).encode())

    def refresh(now: float, forecast: str) -> str:
        told[0]["forecast"] = forecast
        calendar.refresh(now)
        files = list((tmp_path / "calendar").glob("*.json"))
        assert [file.stem for file in files] == [f"{datetime.fromtimestamp(when, UTC):%G-W%V}"]
        rows = json.loads(files[0].read_text(encoding="utf-8"))
        assert len(rows) == len(EVENTS)
        return str(next(r["forecast"] for r in rows if r["title"] == EVENTS[0]["title"]))

    day = 86_400
    assert refresh(when - 2 * day, "1.0%") == "1.0%"
    assert refresh(when - day, "1.2%") == "1.2%"
    assert refresh(when + day, "9.9%") == "1.2%"
