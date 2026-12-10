"""EphemeralRAG: RAM-only, session-isolated conversational memory for RAG."""

from ephemeralrag.adapters.base import RAGAdapter
from ephemeralrag.adapters.custom import CustomRAGAdapter
from ephemeralrag.config.settings import (
    ConcurrencyConfig,
    Config,
    MemoryConfig,
    ObservabilityConfig,
    SecurityConfig,
    SessionConfig,
)
from ephemeralrag.core.engine import EphemeralRAG, SessionHandle
from ephemeralrag.core.exceptions import (
    AdapterError,
    AdapterExecutionError,
    ConfigurationError,
    ContextBudgetExceededError,
    ContextError,
    EphemeralRAGError,
    InvalidAdapterError,
    InvalidMessageError,
    InvalidSessionIdError,
    MalformedResponseError,
    MaxMessagesExceededError,
    MaxSessionsExceededError,
    MemoryLimitError,
    MessageSizeExceededError,
    SessionClosedError,
    SessionError,
    SessionExpiredError,
    SessionNotFoundError,
    SessionOwnershipError,
    TotalMemoryLimitExceededError,
    UnsupportedStorageError,
)
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.core.response import RAGResponse
from ephemeralrag.core.session import ConversationState, SessionMetadata
from ephemeralrag.version import __version__, __version_info__

__all__ = [
    "__version__",
    "__version_info__",
    "EphemeralRAG",
    "SessionHandle",
    "Config",
    "SessionConfig",
    "MemoryConfig",
    "SecurityConfig",
    "ConcurrencyConfig",
    "ObservabilityConfig",
    "ConversationMessage",
    "ConversationState",
    "SessionMetadata",
    "RAGResponse",
    "RAGAdapter",
    "CustomRAGAdapter",
    "EphemeralRAGError",
    "ConfigurationError",
    "UnsupportedStorageError",
    "SessionError",
    "InvalidSessionIdError",
    "SessionNotFoundError",
    "SessionExpiredError",
    "SessionClosedError",
    "SessionOwnershipError",
    "MaxSessionsExceededError",
    "MemoryLimitError",
    "MaxMessagesExceededError",
    "MessageSizeExceededError",
    "TotalMemoryLimitExceededError",
    "ContextError",
    "InvalidMessageError",
    "ContextBudgetExceededError",
    "AdapterError",
    "InvalidAdapterError",
    "AdapterExecutionError",
    "MalformedResponseError",
]
