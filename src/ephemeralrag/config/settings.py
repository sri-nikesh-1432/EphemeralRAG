"""Typed configuration system for EphemeralRAG."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Literal

from ephemeralrag.config.defaults import (
    DEFAULT_AUTO_CLEANUP,
    DEFAULT_CLEANUP_INTERVAL_SECONDS,
    DEFAULT_CONTEXT_BUDGET_TOKENS,
    DEFAULT_FAILED_TURN_POLICY,
    DEFAULT_ISOLATE_SESSIONS,
    DEFAULT_MAX_MESSAGE_BYTES,
    DEFAULT_MAX_MESSAGES_PER_SESSION,
    DEFAULT_MAX_SESSIONS,
    DEFAULT_MAX_TOTAL_MEMORY_BYTES,
    DEFAULT_MEMORY_MODE,
    DEFAULT_PER_SESSION_LOCK,
    DEFAULT_PRESERVE_ORDER,
    DEFAULT_REQUIRE_OWNERSHIP,
    DEFAULT_STORAGE,
    DEFAULT_TTL_SECONDS,
)
from ephemeralrag.core.exceptions import ConfigurationError, UnsupportedStorageError

MemoryMode = Literal["full_history"]
FailedTurnPolicy = Literal["discard", "retain_user"]


@dataclass(frozen=True, slots=True)
class SessionConfig:
    """Configuration for session lifecycle and automatic TTL cleanup."""

    ttl: float = DEFAULT_TTL_SECONDS
    auto_cleanup: bool = DEFAULT_AUTO_CLEANUP
    cleanup_interval: float = DEFAULT_CLEANUP_INTERVAL_SECONDS
    max_sessions: int = DEFAULT_MAX_SESSIONS

    def __post_init__(self) -> None:
        if self.ttl <= 0:
            raise ConfigurationError("session.ttl must be greater than 0.")
        if self.cleanup_interval <= 0:
            raise ConfigurationError("session.cleanup_interval must be greater than 0.")
        if self.max_sessions < 1:
            raise ConfigurationError("session.max_sessions must be at least 1.")


@dataclass(frozen=True, slots=True)
class MemoryConfig:
    """Configuration for volatile RAM-only conversation memory."""

    mode: MemoryMode = DEFAULT_MEMORY_MODE
    preserve_order: bool = DEFAULT_PRESERVE_ORDER
    max_messages_per_session: int = DEFAULT_MAX_MESSAGES_PER_SESSION
    max_message_bytes: int = DEFAULT_MAX_MESSAGE_BYTES
    max_total_memory_bytes: int = DEFAULT_MAX_TOTAL_MEMORY_BYTES
    context_budget_tokens: int | None = DEFAULT_CONTEXT_BUDGET_TOKENS
    failed_turn_policy: FailedTurnPolicy = DEFAULT_FAILED_TURN_POLICY

    def __post_init__(self) -> None:
        if self.mode != "full_history":
            raise ConfigurationError(
                f"Unsupported memory.mode {self.mode!r}. Only 'full_history' is supported."
            )
        if not self.preserve_order:
            raise ConfigurationError("memory.preserve_order must be True.")
        if self.max_messages_per_session < 1:
            raise ConfigurationError("memory.max_messages_per_session must be at least 1.")
        if self.max_message_bytes < 1:
            raise ConfigurationError("memory.max_message_bytes must be at least 1.")
        if self.max_total_memory_bytes < self.max_message_bytes:
            raise ConfigurationError(
                "memory.max_total_memory_bytes must be >= memory.max_message_bytes."
            )
        if self.context_budget_tokens is not None and self.context_budget_tokens < 1:
            raise ConfigurationError("memory.context_budget_tokens must be >= 1 when set.")
        if self.failed_turn_policy not in ("discard", "retain_user"):
            raise ConfigurationError(
                "memory.failed_turn_policy must be 'discard' or 'retain_user'."
            )


@dataclass(frozen=True, slots=True)
class SecurityConfig:
    """Configuration for session isolation and ownership enforcement."""

    isolate_sessions: bool = DEFAULT_ISOLATE_SESSIONS
    require_ownership: bool = DEFAULT_REQUIRE_OWNERSHIP

    def __post_init__(self) -> None:
        if not self.isolate_sessions:
            raise ConfigurationError(
                "security.isolate_sessions cannot be disabled; session isolation is mandatory."
            )


@dataclass(frozen=True, slots=True)
class ConcurrencyConfig:
    """Configuration for per-session locking and concurrency control."""

    per_session_lock: bool = DEFAULT_PER_SESSION_LOCK


@dataclass(frozen=True, slots=True)
class ObservabilityConfig:
    """Configuration for opt-in, privacy-preserving observability."""

    enabled: bool = False
    logger_name: str = "ephemeralrag"
    include_timings: bool = True


def _coerce_section(value: Any, cls: type[Any], section_name: str) -> Any:
    if isinstance(value, cls):
        return value
    if isinstance(value, dict):
        try:
            return cls(**value)
        except TypeError as exc:
            raise ConfigurationError(
                f"Invalid fields in configuration section {section_name!r}: {exc}"
            ) from exc
    raise ConfigurationError(
        f"Configuration section {section_name!r} must be a {cls.__name__} or dict, "
        f"got {type(value).__name__}."
    )


@dataclass(frozen=True, slots=True)
class Config:
    """Top-level validated configuration for EphemeralRAG."""

    storage: str = DEFAULT_STORAGE
    session: SessionConfig | dict[str, Any] = field(default_factory=SessionConfig)
    memory: MemoryConfig | dict[str, Any] = field(default_factory=MemoryConfig)
    security: SecurityConfig | dict[str, Any] = field(default_factory=SecurityConfig)
    concurrency: ConcurrencyConfig | dict[str, Any] = field(default_factory=ConcurrencyConfig)
    observability: ObservabilityConfig | dict[str, Any] = field(
        default_factory=ObservabilityConfig
    )

    def __post_init__(self) -> None:
        if self.storage != "memory":
            raise UnsupportedStorageError(
                f"Unsupported storage backend {self.storage!r}. "
                "EphemeralRAG only supports RAM-only 'memory' storage and refuses to "
                "persist conversations to disk or external databases."
            )
        object.__setattr__(
            self, "session", _coerce_section(self.session, SessionConfig, "session")
        )
        object.__setattr__(
            self, "memory", _coerce_section(self.memory, MemoryConfig, "memory")
        )
        object.__setattr__(
            self, "security", _coerce_section(self.security, SecurityConfig, "security")
        )
        object.__setattr__(
            self,
            "concurrency",
            _coerce_section(self.concurrency, ConcurrencyConfig, "concurrency"),
        )
        object.__setattr__(
            self,
            "observability",
            _coerce_section(self.observability, ObservabilityConfig, "observability"),
        )

    @property
    def session_cfg(self) -> SessionConfig:
        assert isinstance(self.session, SessionConfig)
        return self.session

    @property
    def memory_cfg(self) -> MemoryConfig:
        assert isinstance(self.memory, MemoryConfig)
        return self.memory

    @property
    def security_cfg(self) -> SecurityConfig:
        assert isinstance(self.security, SecurityConfig)
        return self.security

    @property
    def concurrency_cfg(self) -> ConcurrencyConfig:
        assert isinstance(self.concurrency, ConcurrencyConfig)
        return self.concurrency

    @property
    def observability_cfg(self) -> ObservabilityConfig:
        assert isinstance(self.observability, ObservabilityConfig)
        return self.observability

    def to_safe_dict(self) -> dict[str, Any]:
        """Return a JSON-serializable, secret-free dictionary of effective settings."""
        return {
            "storage": self.storage,
            "session": asdict(self.session_cfg),
            "memory": asdict(self.memory_cfg),
            "security": asdict(self.security_cfg),
            "concurrency": asdict(self.concurrency_cfg),
            "observability": asdict(self.observability_cfg),
        }
