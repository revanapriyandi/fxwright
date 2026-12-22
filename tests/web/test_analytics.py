from __future__ import annotations

from zoneinfo import ZoneInfo

import pytest

from fxwright.web.analytics import DAY, Trade, drawdown, histogram, report, sharpe, summarize

UTC = ZoneInfo("UTC")
MONDAY = 1_797_811_200.0  # 21 December 2026, 00:00 UTC


def trade(pnl: float, closed: float = MONDAY, strategy: str = "a") -> Trade:
    return Trade("EURUSD", strategy, closed - 7200, closed, pnl, pnl / 10)


def test_headline_figures() -> None:
    result = summarize([trade(30), trade(10), trade(-10), trade(-10), trade(-5), trade(0)])
    assert result["pnl"] == 15
    assert result["win_rate"] == pytest.approx(2 / 6)
    assert result["profit_factor"] == pytest.approx(40 / 25)
    assert result["payoff"] == pytest.approx(20 / (25 / 3))
    assert (result["win_streak"], result["loss_streak"]) == (2, 3)
    assert result["hold_hours"] == 2


def test_what_cannot_be_calculated_is_missing_rather_than_wrong() -> None:
    nothing = summarize([])
    assert nothing["pnl"] == 0
    assert all(nothing[k] is None for k in ("win_rate", "profit_factor", "expectancy_r", "best"))
    assert summarize([trade(5)])["profit_factor"] is None
    assert sharpe([(MONDAY, 100, 100), (MONDAY + DAY, 101, 101)], UTC) is None


def test_drawdown_counts_from_the_highest_equity_so_far() -> None:
    points = [(float(i), e, e) for i, e in enumerate((100.0, 120.0, 90.0, 130.0))]
    assert [round(d, 6) for _, _, d in drawdown(points)] == [0, 0, -25, 0]


def test_the_period_before_is_kept_apart() -> None:
    now = MONDAY + 40 * DAY
    trades = [trade(1, now - 45 * DAY), trade(2, now - 80 * DAY), trade(4, now - DAY)]
    result = report(trades, [], 30, now, UTC)
    assert result["summary"]["pnl"] == 4
    assert result["previous"]["pnl"] == 1
    assert report(trades, [], 0, now, UTC)["previous"] is None


def test_days_and_hours_follow_the_time_zone_of_the_owner() -> None:
    late = trade(7, MONDAY + 22 * 3600)  # already Tuesday, 05:00 in Jakarta
    result = report([late], [], 0, MONDAY + 2 * DAY, ZoneInfo("Asia/Jakarta"))
    assert result["days"] == [{"date": "2026-12-22", "pnl": 7, "trades": 1}]
    assert result["hours"][5]["trades"] == 1
    assert result["weekdays"][1]["pnl"] == 7


def test_strategies_are_compared_best_first() -> None:
    trades = [trade(-3, strategy="weak"), trade(5, strategy="strong"), trade(2, strategy="strong")]
    rows = report(trades, [], 0, MONDAY + DAY, UTC)["strategies"]
    assert [row["name"] for row in rows] == ["strong", "weak"]
    assert rows[0]["curve"] == [0, 5, 7]


def test_extreme_results_land_in_the_outer_bins() -> None:
    bins = histogram([trade(-90), trade(90), trade(1)])
    assert (bins[0]["trades"], bins[-1]["trades"]) == (1, 1)
    assert sum(b["trades"] for b in bins) == 3
