"""Core session state and safe metadata models."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal
from uuid import UUID

from ephemeralrag.config.settings import Config
from ephemeralrag.core.message import ConversationMessage

SessionStatus = Literal["active", "closed", "expired"]


@dataclass(slots=True)
class ConversationState:
    """Mutable internal state for a single isolated conversation session."""

    session_id: UUID
    created_at: datetime
    last_activity: datetime
    created_monotonic: float
    last_activity_monotonic: float
    configuration: Config
    messages: list[ConversationMessage] = field(default_factory=list)
    status: SessionStatus = "active"
    owner_id: str | None = None


@dataclass(frozen=True, slots=True)
class SessionMetadata:
    """Safe, message-free metadata view of a session."""

    session_id: UUID
    created_at: datetime
    last_activity: datetime
    message_count: int
    status: SessionStatus
    ttl_seconds: float
    expires_in_seconds: float
