"""Who can answer. Adding a provider that speaks OpenAI's format means adding one entry."""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import urlsplit


@dataclass(frozen=True, slots=True)
class Provider:
    id: str
    name: str
    url: str = ""  # of an API in the format of OpenAI. Empty for Claude, which has its own package
    key: str = ""  # name of the secret. Empty when none is needed
    console: str = ""  # where the owner gets a key
    one_click: bool = False  # signs in through the browser


_ALL = (
    Provider(
        "claude",
        "Claude",
        key="ANTHROPIC_API_KEY",
        console="https://platform.claude.com/settings/keys",
    ),
    Provider("codex", "Codex", console="https://developers.openai.com/codex/cli"),
    Provider(
        "openrouter",
        "OpenRouter",
        "https://openrouter.ai/api/v1",
        "OPENROUTER_API_KEY",
        "https://openrouter.ai/keys",
        one_click=True,
    ),
    Provider(
        "openai",
        "OpenAI",
        "https://api.openai.com/v1",
        "OPENAI_API_KEY",
        "https://platform.openai.com/api-keys",
    ),
    Provider(
        "gemini",
        "Google Gemini",
        "https://generativelanguage.googleapis.com/v1beta/openai",
        "GEMINI_API_KEY",
        "https://aistudio.google.com/apikey",
    ),
    Provider(
        "deepseek",
        "DeepSeek",
        "https://api.deepseek.com",
        "DEEPSEEK_API_KEY",
        "https://platform.deepseek.com/api_keys",
    ),
    Provider("xai", "xAI Grok", "https://api.grok.com/v1", "XAI_API_KEY", "https://console.x.ai"),
    Provider(
        "mistral",
        "Mistral",
        "https://api.mistral.ai/v1",
        "MISTRAL_API_KEY",
        "https://console.mistral.ai/api-keys",
    ),
    Provider(
        "groq",
        "Groq",
        "https://api.groq.com/openai/v1",
        "GROQ_API_KEY",
        "https://console.groq.com/keys",
    ),
    Provider(
        "ollama", "Ollama", "http://localhost:11434/v1", console="https://ollama.com/download"
    ),
    Provider("custom", "Custom", key="CUSTOM_AI_API_KEY"),  # its address is a setting
)


def name_of(provider: str, url: str = "") -> str:
    """A server of the owner is called by its address."""
    return urlsplit(url).hostname or PROVIDERS[provider].name


PROVIDERS: dict[str, Provider] = {provider.id: provider for provider in _ALL}
