"""One interface for every provider."""

from __future__ import annotations

import io
import json
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from types import SimpleNamespace as NS
from typing import Any, get_args
from urllib.parse import parse_qs, urlsplit

import pytest
from pydantic import BaseModel

from fxwright import ai
from fxwright.ai import (
    Keys,
    Problem,
    Result,
    Results,
    Turn,
    User,
    claude_code_model,
    codex_model,
    open_model,
    openrouter,
)
from fxwright.ai.access import Catalog, _describe
from fxwright.ai.claude_code_model import ClaudeCodeModel
from fxwright.ai.claude_model import ClaudeModel
from fxwright.ai.codex_model import CodexModel
from fxwright.ai.elsewhere import NO_BROWSER, Elsewhere
from fxwright.ai.open_model import OpenModel
from fxwright.ai.router import Candidate, Health, Router
from fxwright.config import AIConfig, AIConnection, Config
from fxwright.config.files import add_secrets, read_env
from fxwright.config.schema import AIProvider
from fxwright.data.web import fetch_json
from fxwright.domain import FatalError
from fxwright.web.agent.tools import SCHEMAS


class Shape(BaseModel):
    word: str


class Provider:
    def __init__(self, *answers: Any) -> None:
        self.answers = list(answers)
        self.bodies: list[Any] = []

    def __call__(self, url: str, body: Any, key: str, timeout: float) -> Any:
        self.bodies.append(body)
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return {"choices": [answer]}


def model(*answers: Any) -> tuple[OpenModel, Provider]:
    provider = Provider(*answers)
    return OpenModel("me", "Example", "https://ai.example/v1/", "key", "m", 5, provider), provider


def refusal(code: int, body: str = "") -> urllib.error.HTTPError:
    return urllib.error.HTTPError("u", code, "", {}, io.BytesIO(body.encode()))  # type: ignore[arg-type]


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(open_model, "_FIRST_PAUSE", 0.0)


def test_the_settings_and_the_registry_know_the_same_providers() -> None:
    assert set(get_args(AIProvider)) == set(ai.PROVIDERS)


def test_a_tool_call_goes_there_and_back() -> None:
    function = {"name": "get_chart", "arguments": '{"symbol": "EURUSD"}'}
    message = {
        "content": None,
        "tool_calls": [{"id": "7", "type": "function", "function": function}],
        "reasoning_content": "thinking",
        "annotations": [],
    }
    talk, provider = model({"message": message}, {"message": {"content": "Calm."}})
    question = User("EURUSD?")
    reply = talk.turn("Be brief", SCHEMAS, [question])
    assert reply.calls == [("7", "get_chart", {"symbol": "EURUSD"})]
    assert "annotations" not in reply.raw
    assert reply.raw["reasoning_content"] == "thinking"
    history: list[Turn] = [question, reply, Results([Result("7", "1.07", False)])]
    assert talk.turn("Be brief", SCHEMAS, history).texts == ["Calm."]
    sent = provider.bodies[1]["messages"]
    assert [m["role"] for m in sent] == ["system", "user", "assistant", "tool"]
    assert sent[-1]["tool_call_id"] == "7"


def test_tools_are_described_in_words_every_provider_accepts() -> None:
    talk, provider = model({"message": {"content": "ok"}})
    talk.turn("s", SCHEMAS, [])
    text = json.dumps(provider.bodies[0]["tools"])
    assert "additionalProperties" not in text
    tools = {
        t["function"]["name"]: t["function"]["parameters"]["properties"]
        for t in provider.bodies[0]["tools"]
    }
    assert "enum" not in tools["place_order"]["side"]
    assert "enum" in tools["control_bot"]["action"]


@pytest.mark.parametrize(
    ("content", "expected"),
    [('{"word": "a"}', "a"), ('Sure:\n```json\n{"word": "b"}\n```', "b")],
)
def test_a_fixed_shape_is_read_from_any_answer(content: str, expected: str) -> None:
    talk, _ = model({"message": {"content": content}})
    found = talk.fill("s", "t", Shape)
    assert found is not None
    assert found.word == expected


def test_problems_are_told_in_plain_words() -> None:
    with pytest.raises(FatalError, match="cannot be used"):
        model({"message": {"content": "no json"}})[0].fill("s", "t", Shape)
    with pytest.raises(FatalError, match="refused the key"):
        model(refusal(401))[0].turn("s", [], [])
    body = '[{"error": {"message": "no such model"}}]'
    with pytest.raises(FatalError, match="no such model"):
        model(refusal(404, body))[0].turn("s", [], [])
    talk, _ = model(refusal(500), refusal(503), {"message": {"content": "there"}})
    assert talk.turn("s", [], []).texts == ["there"]
    declined = {"message": {"content": None}, "finish_reason": "content_filter"}
    assert model(declined)[0].turn("s", [], []).refused


def test_another_provider_can_take_over_in_the_middle() -> None:
    use = NS(type="tool_use", id="1", name="get_status", input={})
    answer = NS(stop_reason="tool_use", content=[NS(type="text", text="Looking."), use])
    asked: list[Any] = []
    client = NS(messages=NS(create=lambda **request: asked.append(request) or answer))
    claude = ClaudeModel("claude-1", "claude-x", client)
    said = claude.turn("s", [], [User("Status?")])
    assert (said.texts, said.calls) == (["Looking."], [("1", "get_status", {})])
    history: list[Turn] = [User("Status?"), said, Results([Result("1", "fine", True)])]
    claude.turn("s", [], history)
    assert asked[1]["messages"][1]["content"] is answer.content  # its own words, unchanged
    assert asked[1]["messages"][2]["content"][0]["is_error"] is True

    other, provider = model({"message": {"content": "All fine."}})
    then = other.turn("s", [], history)
    sent = provider.bodies[0]["messages"]
    assert sent[2]["tool_calls"][0]["function"] == {"name": "get_status", "arguments": "{}"}
    assert sent[3]["content"] == "Error: fine"
    claude.turn("s", [], [*history, then])
    back = asked[2]["messages"][3]
    assert back == {"role": "assistant", "content": [{"type": "text", "text": "All fine."}]}


def test_codex_only_reads_and_answers(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setattr(codex_model, "program", lambda: "codex")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "secret")
    seen: dict[str, Any] = {}

    def run(command: list[str], **options: Any) -> NS:
        seen.update(command=command, **options)
        schema = json.loads(Path(command[command.index("--output-schema") + 1]).read_text())
        assert schema["additionalProperties"] is False
        answer = {"text": "", "calls": [{"name": "get_status", "input": "{}"}]}
        if "word" in schema["properties"]:
            answer = {"word": "a"}
        Path(command[command.index("-o") + 1]).write_text(json.dumps(answer))
        return NS(returncode=0, stderr=b"")

    talk = CodexModel("c", "gpt-x", 5, tmp_path, run)
    reply = talk.turn("s", SCHEMAS, [User("Status?")])
    assert [(c.name, c.input) for c in reply.calls] == [("get_status", {})]
    assert "ANTHROPIC_API_KEY" not in seen["env"]
    assert seen["env"]["CODEX_HOME"] == str(tmp_path)
    command = seen["command"]
    assert command[command.index("--sandbox") + 1] == "read-only"
    assert "shell_tool" in command
    found = talk.fill("s", "t", Shape)
    assert found is not None
    assert found.word == "a"

    def fail(errors: bytes) -> Problem:
        broken = CodexModel("c", "gpt-x", 5, None, lambda *a, **k: NS(returncode=1, stderr=errors))
        with pytest.raises(Problem) as caught:
            broken.turn("s", [], [])
        return caught.value

    assert fail(b"You have hit your usage limit.").kind == "limit"
    assert fail(b"401 Unauthorized").kind == "access"
    assert fail(b"strange").kind == "down"


def test_a_server_signs_in_with_a_code(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    said = """
    1. Open this link in your browser
       \x1b[94mhttps://auth.openai.com/codex/device\x1b[0m
    2. Enter this one-time code \x1b[90m(expires in 15 minutes)\x1b[0m
       \x1b[94mAB12-CD345\x1b[0m
    """
    script = tmp_path / "fake.py"
    script.write_text(
        "import os, pathlib, sys\n"
        f"print({said!r})\n"
        "assert sys.argv[1:] == ['login', '--device-auth']\n"
        "pathlib.Path(os.environ['CODEX_HOME'], 'auth.json').write_text('{}')\n"
    )
    real = codex_model.subprocess.Popen
    monkeypatch.setattr(codex_model, "program", lambda: "codex")
    monkeypatch.setattr(
        codex_model.subprocess,
        "Popen",
        lambda command, **options: real([sys.executable, str(script), *command[1:]], **options),
    )
    monkeypatch.setenv(NO_BROWSER, "1")
    elsewhere = Elsewhere(tmp_path)
    codex_model.sign_in(tmp_path, elsewhere)
    url = "https://auth.openai.com/codex/device"
    assert elsewhere.note() == {"url": url, "code": "AB12-CD345"}


def claude_code(said: dict[str, Any], code: int = 0) -> tuple[Any, dict[str, Any]]:
    seen: dict[str, Any] = {}

    def run(command: list[str], **options: Any) -> NS:
        told = Path(command[command.index("--system-prompt-file") + 1]).read_text(encoding="utf-8")
        seen.update(command=command, system=told, **options)
        return NS(returncode=code, stdout=json.dumps(said).encode(), stderr=b"")

    return ClaudeCodeModel("claude-1-opus", "opus", 5, run), seen


def test_claude_code_only_reads_and_answers(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(claude_code_model, "program", lambda: "claude")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "secret")
    answer = {"text": "", "calls": [{"name": "get_status", "input": "{}"}]}
    talk, seen = claude_code({"structured_output": answer})
    reply = talk.turn("Be brief", SCHEMAS, [User("Status?")])
    assert [(c.name, c.input) for c in reply.calls] == [("get_status", {})]
    assert "ANTHROPIC_API_KEY" not in seen["env"]  # a key would be billed instead of the plan
    command = seen["command"]
    assert command[command.index("--tools") + 1] == ""
    assert "--safe-mode" in command
    assert "Be brief" in seen["system"]
    assert b"Status?" in seen["input"]
    assert "Status?" not in seen["system"]
    found = claude_code({"structured_output": {"word": "a"}})[0].fill("s", "t", Shape)
    assert found is not None
    assert found.word == "a"

    declined = claude_code({"stop_reason": "refusal"})[0]
    assert declined.turn("s", [], []).refused
    assert declined.fill("s", "t", Shape) is None


@pytest.mark.parametrize(
    ("said", "kind"),
    [
        ({"api_error_status": 429, "result": "You have hit your limit"}, "limit"),
        ({"api_error": "no_credential", "result": "Not logged in"}, "access"),
        ({"api_error_status": 401}, "access"),
        ({"api_error_status": 404, "result": "no such model"}, "request"),
        ({}, "down"),
    ],
)
def test_problems_of_claude_code_have_a_kind(
    monkeypatch: pytest.MonkeyPatch, said: dict[str, Any], kind: str
) -> None:
    monkeypatch.setattr(claude_code_model, "program", lambda: "claude")
    with pytest.raises(Problem) as caught:
        claude_code({"is_error": True, **said}, 1)[0].turn("s", [], [])
    assert caught.value.kind == kind


def test_claude_uses_the_key_first_and_claude_code_without_one(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    signed_in = True
    monkeypatch.setattr(claude_code_model, "is_signed_in", lambda: signed_in)
    monkeypatch.setattr("fxwright.claude.client", lambda key, timeout: key)
    one = AIConnection(provider="claude", model="opus")
    assert isinstance(Keys({}.get, tmp_path).connect(one), ClaudeCodeModel)
    assert isinstance(Keys({"ANTHROPIC_API_KEY": "k"}.get, tmp_path).connect(one), ClaudeModel)
    assert not Keys({}.get, tmp_path).is_ready("claude", 2)  # one sign-in per computer
    signed_in = False
    with pytest.raises(Problem, match="Connect Claude"):
        Keys({}.get, tmp_path).connect(one)


def test_the_sign_in_is_asked_from_claude_code(monkeypatch: pytest.MonkeyPatch) -> None:
    answers = [b'{"loggedIn": false}', b'{"loggedIn": true}']
    monkeypatch.setattr(claude_code_model, "program", lambda: "claude")
    monkeypatch.setattr(
        claude_code_model.subprocess, "run", lambda *a, **k: NS(stdout=answers.pop(0))
    )
    monkeypatch.setattr(claude_code_model, "_known", (0.0, False))
    assert not claude_code_model.is_signed_in()
    monkeypatch.setattr(claude_code_model, "_known", (0.0, False))
    assert claude_code_model.is_signed_in()
    assert claude_code_model.is_signed_in()  # kept, not asked a third time


def test_claude_code_tells_its_models_itself(monkeypatch: pytest.MonkeyPatch) -> None:
    listed = [
        {"value": "default", "displayName": "Default", "description": "Opus 9 · Best"},
        {"value": "opus", "displayName": "Opus", "description": "Opus 9 · Best"},
        {"value": "new", "displayName": "New", "description": "For everything"},
    ]
    hello = {"type": "control_response", "response": {"response": {"models": listed}}}
    said = [b'{"type": "system"}\n' + json.dumps(hello).encode(), b""]
    monkeypatch.setattr(claude_code_model, "program", lambda: "claude")
    monkeypatch.setattr(claude_code_model.subprocess, "run", lambda *a, **k: NS(stdout=said.pop(0)))
    assert claude_code_model.models() == [
        {"id": "opus", "name": "Claude Opus 9"},
        {"id": "new", "name": "Claude New"},
    ]
    with pytest.raises(Problem, match="did not answer"):
        claude_code_model.models()


def test_the_picker_asks_codex_for_new_models(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    def listed(name: str) -> str:
        return json.dumps({"models": [{"slug": name, "visibility": "list"}]})

    (tmp_path / "models_cache.json").write_text(listed("old"))
    monkeypatch.setattr(codex_model, "program", lambda: "codex")
    monkeypatch.setattr(codex_model.subprocess, "run", lambda *a, **k: NS(stdout=listed("new")))
    assert [one["id"] for one in codex_model.models(tmp_path)] == ["old"]
    assert [one["id"] for one in codex_model.models(tmp_path, refresh=True)] == ["new"]
    monkeypatch.setattr(codex_model.subprocess, "run", lambda *a, **k: NS(stdout=b""))
    assert [one["id"] for one in codex_model.models(tmp_path, refresh=True)] == ["old"]


def test_openrouter_returns_to_the_interface(tmp_path: Path) -> None:
    class Owner(Elsewhere):
        def show(self, url: str, code: str = "") -> None:
            query = parse_qs(urlsplit(url).query)
            assert query["callback_url"] == ["http://localhost:8790/signed-in"]
            self.answer({"code": "c", "state": given or query["state"][0]})

    given = ""
    key = openrouter.sign_in_elsewhere(
        "http://localhost:8790", Owner(tmp_path), lambda *_: {"key": "k"}
    )
    assert key == "k"
    given = "somebody else"
    with pytest.raises(FatalError):
        openrouter.sign_in_elsewhere(
            "http://localhost:8790", Owner(tmp_path), lambda *_: {"key": "k"}
        )


# --- several connections ---
class Fake:
    def __init__(self, answer: Any) -> None:
        self.answer, self.asked = answer, 0

    def fill(self, system: str, text: str, shape: Any) -> Any:
        self.asked += 1
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer


def router(folder: Path, task: Any, **models: tuple[Fake, bool]) -> Router:
    listed = [
        Candidate(name, name, light, lambda left, found=fake: found)  # type: ignore[misc]
        for name, (fake, light) in models.items()
    ]
    return Router(listed, Health(folder / "health.json"), task, 60)


def test_the_next_ai_takes_over_when_a_limit_is_reached(tmp_path: Path) -> None:
    best, second = Fake(Problem("full", "limit", 1800)), Fake("second")
    for _ in range(3):
        found = router(tmp_path, "trade", best=(best, False), second=(second, False))
        assert found.fill("s", "t", Shape) == "second"  # type: ignore[comparison-overlap]
    assert (best.asked, second.asked) == (1, 3)  # it is left alone until the limit is over
    row = Health(tmp_path / "health.json").all()["best"]
    assert row["kind"] == "limit"
    assert 1700 < row["until"] - time.time() <= 1800
    shown = Health(tmp_path / "health.json").report()
    assert [(shown[k]["resting"], shown[k]["answers"]) for k in ("best", "second")] == [
        (True, 0),
        (False, 3),
    ]
    Health(tmp_path / "health.json").forgive("best")
    best.answer = "best"
    again = router(tmp_path, "trade", best=(best, False), second=(second, False))
    assert again.fill("s", "t", Shape) == "best"  # type: ignore[comparison-overlap]


def test_light_work_spares_the_best_ai(tmp_path: Path) -> None:
    best, cheap = Fake("best"), Fake("cheap")
    listed = {"best": (best, False), "cheap": (cheap, True)}
    assert router(tmp_path, "light", **listed).fill("s", "t", Shape) == "cheap"  # type: ignore[comparison-overlap]
    assert router(tmp_path, "trade", **listed).fill("s", "t", Shape) == "best"  # type: ignore[comparison-overlap]
    cheap.answer = Problem("full", "limit")
    assert router(tmp_path, "light", **listed).fill("s", "t", Shape) == "best"  # type: ignore[comparison-overlap]


def test_when_nobody_can_answer_it_says_so(tmp_path: Path) -> None:
    with pytest.raises(FatalError, match="Connect an AI"):
        router(tmp_path, "agent").fill("s", "t", Shape)
    full, gone = Fake(Problem("full", "limit")), Fake(FatalError("not set up"))
    with pytest.raises(FatalError, match="No AI can answer"):
        router(tmp_path, "agent", full=(full, False), gone=(gone, False)).fill("s", "t", Shape)
    with pytest.raises(FatalError, match="No AI can answer"):
        router(tmp_path, "agent", full=(full, False)).fill("s", "t", Shape)


def test_every_account_has_its_own_key(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    known = {"OPENAI_API_KEY": "a", "OPENAI_API_KEY_3": "c"}
    keys = Keys(known.get, tmp_path)
    assert keys.accounts("openai") == [1, 3]
    assert (keys.key("openai", 3), keys.key("openai", 2)) == ("c", "")
    assert keys.codex_home(1) is None
    assert keys.codex_home(2) == tmp_path / "accounts" / "codex-2"
    for runs in (True, False):
        monkeypatch.setattr("fxwright.ai.access._is_running", lambda url, runs=runs: runs)
        assert keys.is_ready("ollama") is runs
    assert keys.is_ready("custom", 1, "http://localhost:1234/v1")
    with pytest.raises(Problem, match="Connect Mistral"):
        keys.connect(AIConnection(provider="mistral", model="m"))
    with pytest.raises(Problem, match="Choose a model"):
        keys.connect(AIConnection(provider="openai"))


def test_the_same_connection_is_not_listed_twice() -> None:
    one = {"provider": "openai", "model": "m"}
    AIConfig.model_validate({"connections": [one, {**one, "account": 2}]})
    with pytest.raises(ValueError, match="twice"):
        AIConfig.model_validate({"connections": [one, one]})


@pytest.mark.parametrize("url", ["http://ai.example/v1", "file:///etc/passwd", "ftp://localhost"])
def test_keys_never_travel_unprotected(url: str) -> None:
    market = [{"symbol": "EURUSD", "strategies": ["trend_breakout"]}]
    connection = {"provider": "custom", "model": "m", "url": url}
    with pytest.raises(ValueError, match="https"):
        Config.model_validate({"markets": market, "ai": {"connections": [connection]}})
    with pytest.raises(ValueError, match="https"):
        fetch_json(url, "key", 1)


def test_models_are_searched_and_kept(monkeypatch: pytest.MonkeyPatch) -> None:
    rows = [
        {"id": "models/fast-1", "name": "Fast One"},
        {"id": "no-tools", "supported_parameters": ["seed"]},
        {"id": "smart-2", "pricing": {"prompt": "0.000002", "completion": "0.00001"}},
        {"id": "auto", "pricing": {"prompt": "-1", "completion": "-1"}},
    ]
    asked: list[str] = []
    monkeypatch.setattr(
        "fxwright.ai.access.list_models", lambda name, url, key: asked.append(url) or rows
    )
    catalog, keys = Catalog(), Keys(lambda name: "key", Path())
    one = AIConnection(provider="openai")
    found = catalog.search(one, keys, "")
    assert [row["id"] for row in found] == ["fast-1", "smart-2", "auto"]
    assert found[1]["price"] == pytest.approx([2, 10])
    assert found[2]["price"] is None
    assert [r["id"] for r in catalog.search(one, keys, "one")] == ["fast-1"]
    assert len(asked) == 1
    assert _describe({"id": "x"}) == {"id": "x", "name": "x", "price": None}


def test_one_click_gives_a_key_only_to_the_right_answer(tmp_path: Path) -> None:
    exchanged: list[Any] = []

    def exchange(url: str, body: Any, token: str, timeout: float) -> Any:
        exchanged.append(body)
        return {"key": "sk-new"}

    def owner(page: str) -> None:
        query = parse_qs(urlsplit(page).query)
        back = query["callback_url"][0].replace("localhost", "127.0.0.1")

        def answer() -> None:
            with pytest.raises(urllib.error.HTTPError):
                urllib.request.urlopen(f"{back}?code=stolen&state=wrong")
            urllib.request.urlopen(f"{back}?code=good&state={query['state'][0]}").read()

        threading.Thread(target=answer).start()

    key = openrouter.sign_in(owner, exchange)
    assert key == "sk-new"
    assert exchanged[0]["code"] == "good"
    add_secrets(tmp_path / ".env", {"OPENROUTER_API_KEY": key})
    assert read_env(tmp_path / ".env") == {"OPENROUTER_API_KEY": "sk-new"}
