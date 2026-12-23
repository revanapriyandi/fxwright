"""Configure once, up front."""

from fxwright.config.files import add_secrets, load_config, load_env, read_config, read_env
from fxwright.config.profiles import RISK_PROFILES
from fxwright.config.schema import (
    AgentConfig,
    AIConfig,
    AIConnection,
    BrainConfig,
    BrokerConfig,
    Config,
    CostConfig,
    JevConfig,
    LearningConfig,
    LLMConfig,
    MarketConfig,
    NewsConfig,
    RiskConfig,
    ServiceConfig,
    TeamConfig,
    TeamMember,
    TurmoilConfig,
)

__all__ = [
    "RISK_PROFILES",
    "AIConfig",
    "AIConnection",
    "AgentConfig",
    "BrainConfig",
    "BrokerConfig",
    "Config",
    "CostConfig",
    "JevConfig",
    "LLMConfig",
    "LearningConfig",
    "MarketConfig",
    "NewsConfig",
    "RiskConfig",
    "ServiceConfig",
    "TeamConfig",
    "TeamMember",
    "TurmoilConfig",
    "add_secrets",
    "load_config",
    "load_env",
    "read_config",
    "read_env",
]
