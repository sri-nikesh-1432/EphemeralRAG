"""Structured exception hierarchy for EphemeralRAG."""

from __future__ import annotations

from uuid import UUID


class EphemeralRAGError(Exception):
    """Base exception for all EphemeralRAG errors."""


# --- Configuration Errors ---


class ConfigurationError(EphemeralRAGError):
    """Raised when configuration values are invalid or incompatible."""


class UnsupportedStorageError(ConfigurationError):
    """Raised when a non-RAM or unsupported storage backend is requested."""


# --- Session Errors ---


class SessionError(EphemeralRAGError):
    """Base exception for session lifecycle and lookup errors."""

    def __init__(self, message: str, session_id: UUID | str | None = None) -> None:
        super().__init__(message)
        self.session_id = session_id


class InvalidSessionIdError(SessionError):
    """Raised when a supplied session identifier is malformed."""


class SessionNotFoundError(SessionError):
    """Raised when no session exists for the given identifier."""


class SessionExpiredError(SessionError):
    """Raised when attempting to use a session that has expired due to inactivity."""


class SessionClosedError(SessionError):
    """Raised when attempting to use a session that was explicitly closed."""


class SessionOwnershipError(SessionError):
    """Raised when a caller fails session ownership validation."""


class MaxSessionsExceededError(SessionError):
    """Raised when the maximum number of active sessions is reached."""


# --- Memory Errors ---


class MemoryLimitError(EphemeralRAGError):
    """Base exception for in-memory storage limit violations."""


class MaxMessagesExceededError(MemoryLimitError):
    """Raised when a session exceeds its configured maximum message count."""


class MessageSizeExceededError(MemoryLimitError):
    """Raised when a single message exceeds the configured byte size limit."""


class TotalMemoryLimitExceededError(MemoryLimitError):
    """Raised when estimated total RAM usage across sessions exceeds the configured limit."""


# --- Context Errors ---


class ContextError(EphemeralRAGError):
    """Base exception for context assembly and validation errors."""


class InvalidMessageError(ContextError):
    """Raised when a conversation message fails structural validation."""


class ContextBudgetExceededError(ContextError):
    """Raised when assembled conversation context exceeds the configured budget."""

    def __init__(
        self,
        message: str,
        *,
        estimated_tokens: int,
        max_tokens: int,
    ) -> None:
        super().__init__(message)
        self.estimated_tokens = estimated_tokens
        self.max_tokens = max_tokens


# --- Adapter Errors ---


class AdapterError(EphemeralRAGError):
    """Base exception for RAG adapter validation and execution failures."""


class InvalidAdapterError(AdapterError):
    """Raised when the provided RAG adapter does not satisfy the RAGAdapter protocol."""


class AdapterExecutionError(AdapterError):
    """Raised when the connected RAG adapter raises an exception during generation."""

    def __init__(self, message: str, *, cause: BaseException | None = None) -> None:
        super().__init__(message)
        self.cause = cause


class MalformedResponseError(AdapterError):
    """Raised when an adapter returns an invalid or malformed response."""
