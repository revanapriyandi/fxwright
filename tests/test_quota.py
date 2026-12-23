"""How much of each AI is left, and who takes over when nothing is."""

from __future__ import annotations

import io
import json
import sys
import time
import urllib.error
from collections.abc import Callable
from email.message import Message
from pathlib import Path
from typing import Any

import pytest

from fxwright.ai import Keys, Problem, called, claude_code_model, codex_model, quota
from fxwright.ai.codex_model import CodexModel
from fxwright.ai.model import Window
from fxwright.ai.open_model import explain
from fxwright.ai.program import converse
from fxwright.ai.router import Candidate, Health, Router
from fxwright.brain.experience import Bet
from fxwright.brain.mind import Said, Verdict, key_of
from fxwright.config import AIConnection, Config
from fxwright.team import leans
from tests.test_ai import Fake, Shape
from tests.test_team import AI, Agents, World, team, wait

SOON = 1_798_053_309
CODEX = {
    "ordinaryUsageAllowed": False,
    "rateLimits": {
        "primary": {"usedPercent": 100, "windowDurationMins": 300, "resetsAt": SOON},
        "secondary": {"usedPercent": 47, "windowDurationMins": 10080, "resetsAt": 1_798_447_883},
        "credits": {"hasCredits": False, "unlimited": False, "balance": None},
        "planType": "team",
        "rateLimitReachedType": "workspace_member_credits_depleted",
    },
}
CLAUDE = {
    "subscription_type": "pro",
    "rate_limits": {
        "five_hour": {"utilization": 0, "resets_at": None},
        "seven_day": {"utilization": 63, "resets_at": "2026-12-28T07:00:00+00:00"},
        "seven_day_opus": {"utilization": 100, "resets_at": "2026-12-27T07:00:00+00:00"},
        "extra_usage": {"is_enabled": False},
    },
}


# --- what the providers tell ---
def test_codex_tells_what_is_left_and_when_it_is_back(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(codex_model, "program", lambda: "codex")
    monkeypatch.setattr(codex_model, "converse", lambda *_: {"id": 2, "result": CODEX})
    found = codex_model.quota()
    assert found.plan == "team"
    assert found.windows == (Window(300, 100, SOON), Window(10080, 47, 1_798_447_883))
    assert found.is_used_up
    assert found.back == SOON  # not the end of the week, which has room
    free = {**CODEX, "ordinaryUsageAllowed": True}
    free["rateLimits"] = {**CODEX["rateLimits"], "rateLimitReachedType": None}  # type: ignore[dict-item]
    monkeypatch.setattr(codex_model, "converse", lambda *_: {"id": 2, "result": free})
    assert not codex_model.quota().is_used_up
    monkeypatch.setattr(codex_model, "converse", lambda *_: {"id": 2, "error": {"message": "401"}})
    with pytest.raises(Problem):
        codex_model.quota()


def test_claude_code_tells_the_week_of_the_model_as_well(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(claude_code_model, "_control", lambda *_: CLAUDE)
    sonnet, opus = claude_code_model.quota("sonnet"), claude_code_model.quota("opus")
    assert [(w.minutes, w.used) for w in sonnet.windows] == [(300, 0), (10080, 63)]
    assert not sonnet.is_used_up
    assert opus.is_used_up
    assert opus.back == 1_798_354_800


def test_money_is_read_where_the_provider_tells_it(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    told = {
        "https://openrouter.ai/api/v1/key": {"data": {"limit_remaining": 7.5}},
        "https://openrouter.ai/api/v1/credits": {"data": {"total_credits": 10, "total_usage": 6}},
        "https://api.deepseek.com/user/balance": {
            "is_available": False,
            "balance_infos": [{"currency": "USD", "total_balance": "0.00"}],
        },
    }
    monkeypatch.setattr(quota, "fetch_json", lambda url, key, timeout: told[url])
    keys = Keys(lambda _: "k", tmp_path)

    def ask(provider: Any) -> Any:
        return quota.quota_of(AIConnection(provider=provider, model="m"), keys)

    assert (ask("openrouter").left, ask("openrouter").currency) == (4, "USD")  # the smaller one
    assert ask("deepseek").is_used_up
    assert ask("mistral") is None  # it does not tell, and nothing is made up

    def forbidden(url: str, key: str, timeout: float) -> Any:
        if url.endswith("credits"):
            raise OSError("403")
        return told[url]

    monkeypatch.setattr(quota, "fetch_json", forbidden)
    assert ask("openrouter").left == 7.5


def test_a_program_is_asked_line_by_line(tmp_path: Path) -> None:
    """Codex stops when its input ends, so it has to stay open until the answer is there."""
    script = tmp_path / "talk.py"
    script.write_text(
        "import sys, json\n"
        "for line in sys.stdin:\n"
        "    print('noise'); print(json.dumps({'id': json.loads(line)['id'] * 10}), flush=True)\n"
    )
    command = [sys.executable, str(script)]
    assert converse(command, [{"id": 1}, {"id": 2}], lambda d: d.get("id") == 20, {}, 20) == {
        "id": 20
    }
    assert converse(command, [{"id": 1}], lambda d: d.get("id") == 99, {}, 1) is None


# --- a used up limit ---
def test_out_of_credits_is_a_limit_that_ends_when_codex_says_so(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class Done:
        returncode, stdout = 1, b""
        stderr = b"ERROR: Your workspace is out of credits. Ask your workspace owner to refill."

    monkeypatch.setattr(codex_model, "program", lambda: "codex")
    back = time.time() + 900
    told = {**CODEX, "rateLimits": {**CODEX["rateLimits"]}}  # type: ignore[dict-item]
    told["rateLimits"]["primary"] = {"usedPercent": 100, "resetsAt": back}  # type: ignore[index]
    monkeypatch.setattr(codex_model, "converse", lambda *_: {"id": 2, "result": told})
    with pytest.raises(Problem) as caught:
        CodexModel("c", "m", 60, run=lambda *_, **__: Done()).fill("s", "t", Shape)
    assert caught.value.kind == "limit"
    assert caught.value.wait is not None
    assert 900 <= caught.value.wait <= 1000
    # When nobody tells, the usual rest applies.
    monkeypatch.setattr(codex_model, "converse", lambda *_: None)
    with pytest.raises(Problem) as caught:
        CodexModel("c", "m", 60, run=lambda *_, **__: Done()).fill("s", "t", Shape)
    assert (caught.value.kind, caught.value.wait) == ("limit", None)


def test_the_router_tells_who_answered_and_whether_it_is_a_reserve(tmp_path: Path) -> None:
    def router(best: Any) -> Router:
        listed = [("light", True, Fake("x")), ("best", False, best), ("second", False, Fake("y"))]
        return Router(
            [Candidate(n, n, light, lambda _, f=fake: f) for n, light, fake in listed],  # type: ignore[misc]
            Health(tmp_path / "h.json"),
            "trade",
        )

    one = router(Fake("best"))
    assert not one.is_on_reserve
    one.fill("s", "t", Shape)
    assert (one.first_choice, one.answered_by) == ("best", "best")
    two = router(Fake(Problem("full", "limit", 600)))
    two.fill("s", "t", Shape)
    assert (two.first_choice, two.answered_by) == ("best", "second")
    assert two.is_on_reserve


# --- a reserve is another mind ---
def lean(facts: dict[str, Any]) -> Verdict:
    return wait(facts).model_copy(update={"lean": "buy", "lean_chance": 0.6})


class Two(Agents):
    """Answers as the first choice, or as the reserve."""

    by = "codex-1-x"

    def connect(self, member: Any) -> Any:
        model = super().connect(member)
        model.first_choice, model.answered_by = "codex-1-x", self.by
        model.is_on_reserve = self.by != "codex-1-x"
        return model


@pytest.fixture
def world(make_config: Callable[..., Config]) -> World:
    return World(make_config(ai=AI, team=team()), Two(decider=lean))


def test_a_reserve_keeps_a_record_of_its_own(world: World) -> None:
    key = key_of(world.engine.config.team.members[0])
    for _ in range(12):
        world.bar()
    mine = leans(world.store, key)["judged"]
    assert mine > 0
    world.agents.by = "claude-1-y"  # type: ignore[attr-defined]
    for _ in range(12):
        world.bar()
    others = [v for v in world.store.views(f"lean:{key}@claude-1-y")]
    assert others
    assert len(world.store.views(f"lean:{key}")) <= mine + 1  # the one that was still open
    said = [row for row in world.store.incidents(20) if row["kind"] == "ai"]
    assert len(said) == 1  # told once, not at every answer
    assert "claude-1-y" in said[0]["what"]
    world.agents.by = "codex-1-x"  # type: ignore[attr-defined]
    world.bar()
    assert len([r for r in world.store.incidents(20) if r["kind"] == "ai"]) == 2


def test_the_chance_a_reserve_names_is_corrected_by_its_own_record(world: World) -> None:
    key = key_of(world.engine.config.team.members[0])
    for i in range(60):  # the first choice names 90% and is always wrong
        id = world.store.log_thought(i, "EURUSD", "buy", "opened", {})
        world.store.log_view(id, key, "EURUSD", "buy", Bet(1, 1.0, 0.9, 1.2, i * 1e5, 9e9), 0.9)
        world.store.settle_view(world.store.open_views("EURUSD")[-1][0], -1.0, i * 1e5 + 1)
    team_ = world.engine.team
    assert team_.trust_in(key) < 0.05
    assert team_.trust_in(f"{key}@claude-1-y") == 0.5  # not blamed for the other


def test_a_reserve_is_spared_for_what_matters(
    make_config: Callable[..., Config],
) -> None:
    config = make_config(ai=AI, team=team(look_minutes=5))
    agents = Two(decider=lean)
    world = World(config, agents)
    world.bar()
    engine, market = world.engine, config.markets[0]
    now = world.broker.now()
    bars = world.broker.bars("EURUSD", "H1", 300)
    asked: list[str] = []
    engine._think = lambda *a: asked.append(a[-1])  # type: ignore[method-assign,assignment]
    engine._looked["EURUSD"] = now - 3600
    engine._look_out(market, bars, world.broker.account(), now)
    assert asked == ["look"]
    agents.by = "claude-1-y"
    engine._look_out(market, bars, world.broker.account(), now)
    assert asked == ["look"]  # no routine
    engine._news.add("EURUSD")
    engine._look_out(market, bars, world.broker.account(), now)
    assert asked == ["look", "news"]


def test_the_card_shows_each_reserve_with_its_own_record(world: World) -> None:
    from fxwright.web.team import overview

    for by in ("codex-1-x", "claude-1-y"):
        world.agents.by = by  # type: ignore[attr-defined]
        for _ in range(8):
            world.bar()
    member = overview(world.engine.config, world.store)["members"][0]
    assert [one["name"] for one in member["reserves"]] == ["claude-1-y"]
    assert member["reserves"][0]["leans"]["judged"] + member["leans"]["judged"] > 0


# --- a server of the owner, such as one that shares several accounts ---
OWN = AIConnection(provider="custom", model="gpt-6.3-astra", url="https://ai.example.com/v1")


def limit(window: str, used: int, most: int = 200, resets: str = "2026-12-28T07:00:00Z") -> Any:
    return {
        "limit_type": "credits",
        "limit_window": window,
        "max_value": most,
        "current_value": used,
        "remaining_value": most - used,
        "reset_at": resets,
    }


def test_a_server_of_ones_own_may_tell_what_its_accounts_have_left(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    asked: list[Any] = []
    told: Any = {"limits": [limit("5h", 200), limit("7d", 50)], "upstream_limits": []}

    def fetch(url: str, key: str, timeout: float) -> Any:
        asked.append((url, key))
        if isinstance(told, Exception):
            raise told
        return told

    monkeypatch.setattr(quota, "fetch_json", fetch)
    keys = Keys(lambda _: "k", tmp_path)
    found = quota.quota_of(OWN, keys)
    assert asked == [("https://ai.example.com/v1/usage", "k")]
    assert found is not None
    assert found.windows == (Window(300, 100, 1_798_441_200), Window(10080, 25, 1_798_441_200))
    assert found.is_used_up
    assert found.back == 1_798_441_200
    # The key may have a limit of its own. The one that ends first is what counts.
    told = {"limits": [limit("7d", 180)], "upstream_limits": [limit("5h", 0), limit("7d", 50)]}
    found = quota.quota_of(OWN, keys)
    assert found is not None
    assert [(w.minutes, w.used) for w in found.windows] == [(300, 0), (10080, 90)]
    # LM Studio and others know nothing of the kind. That is no trouble.
    told = urllib.error.HTTPError("u", 404, "", None, None)  # type: ignore[arg-type]
    assert quota.quota_of(OWN, keys) is None
    told = {"anything": 1}
    assert quota.quota_of(OWN, keys) is None
    told = urllib.error.HTTPError("u", 401, "", None, None)  # type: ignore[arg-type]
    with pytest.raises(Problem, match=r"ai\.example\.com refused the key"):
        quota.quota_of(OWN, keys)


def test_a_server_of_ones_own_is_called_by_its_name(tmp_path: Path) -> None:
    config = Config.model_validate(
        {
            "markets": [{"symbol": "EURUSD", "strategies": ["trend_breakout"]}],
            "ai": {"connections": [OWN.model_dump()]},
        }
    )
    assert called(config, OWN.id) == "ai.example.com gpt-6.3-astra"


def test_it_thinks_as_briefly_as_codex_does(tmp_path: Path) -> None:
    sent: list[Any] = []

    def send(url: str, body: Any, key: str, timeout: float) -> Any:
        sent.append(body)
        return {"choices": [{"message": {"content": '{"word": "yes"}'}}]}

    for model in ("gpt-6.3-astra", "llama-4"):
        one = Keys(lambda _: "k", tmp_path).connect(OWN.model_copy(update={"model": model}))
        one._send = send  # type: ignore[attr-defined]
        one.fill("s", "t", Shape)
    assert sent[0]["reasoning_effort"] == "low"
    assert "reasoning_effort" not in sent[1]  # not every server accepts what it does not know


def test_the_end_of_a_limit_is_read_from_the_answer() -> None:
    def error(**more: Any) -> urllib.error.HTTPError:
        body = io.BytesIO(json.dumps({"error": {"message": "usage limit", **more}}).encode())
        return urllib.error.HTTPError("u", 429, "", Message(), body)

    assert explain("x", error(resets_in_seconds=600)).wait == 600
    wait = explain("x", error(resets_at=time.time() + 900)).wait
    assert wait is not None
    assert 890 < wait <= 900
    assert explain("x", error()).wait is None


def test_the_same_model_through_another_account_is_the_same_mind(world: World) -> None:
    team_ = world.engine.team

    def said(by: str) -> Said:
        return Said("d", "decider:ab", "D", "decide", {}, "", 1.0, by, "codex-1-gpt-6")

    assert team_.record_of(said("codex-1-gpt-6")) == "decider:ab"
    assert team_.record_of(said("custom-1-gpt-6")) == "decider:ab"
    assert team_.record_of(said("codex-2-gpt-6")) == "decider:ab"
    assert team_.record_of(said("claude-1-sonnet")) == "decider:ab@claude-1-sonnet"
