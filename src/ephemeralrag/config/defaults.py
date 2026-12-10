"""Default configuration constants for EphemeralRAG."""

from __future__ import annotations

DEFAULT_STORAGE = "memory"

# Session lifecycle defaults
DEFAULT_TTL_SECONDS: float = 1800.0
DEFAULT_AUTO_CLEANUP: bool = True
DEFAULT_CLEANUP_INTERVAL_SECONDS: float = 60.0
DEFAULT_MAX_SESSIONS: int = 10_000

# Memory engine defaults
DEFAULT_MEMORY_MODE = "full_history"
DEFAULT_PRESERVE_ORDER: bool = True
DEFAULT_MAX_MESSAGES_PER_SESSION: int = 10_000
DEFAULT_MAX_MESSAGE_BYTES: int = 1_048_576  # 1 MiB
DEFAULT_MAX_TOTAL_MEMORY_BYTES: int = 536_870_912  # 512 MiB
DEFAULT_CONTEXT_BUDGET_TOKENS: int | None = None
DEFAULT_FAILED_TURN_POLICY = "discard"

# Security defaults
DEFAULT_ISOLATE_SESSIONS: bool = True
DEFAULT_REQUIRE_OWNERSHIP: bool = False

# Concurrency defaults
DEFAULT_PER_SESSION_LOCK: bool = True
