"""Immutable conversation message data model."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from types import MappingProxyType
from typing import Any, Mapping
from uuid import UUID

from ephemeralrag.utils.identifiers import generate_secure_uuid
from ephemeralrag.utils.validation import MessageRole, validate_role


@dataclass(frozen=True, slots=True)
class ConversationMessage:
    """An immutable message stored within a single session's volatile memory."""

    role: MessageRole
    content: str
    id: UUID = field(default_factory=generate_secure_uuid)
    timestamp: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    metadata: Mapping[str, Any] | None = None

    def __post_init__(self) -> None:
        validate_role(self.role)
        if not isinstance(self.content, str):
            raise TypeError(
                f"ConversationMessage.content must be str, got {type(self.content).__name__}."
            )
        if self.timestamp.tzinfo is None:
            raise ValueError("ConversationMessage.timestamp must be timezone-aware.")
        if self.metadata is not None and not isinstance(self.metadata, MappingProxyType):
            object.__setattr__(self, "metadata", MappingProxyType(dict(self.metadata)))

    def estimated_bytes(self) -> int:
        """Estimate the UTF-8 byte footprint of the message content and role."""
        return len(self.content.encode("utf-8")) + len(self.role.encode("utf-8")) + 64
