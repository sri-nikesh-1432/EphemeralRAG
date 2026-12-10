"""Metadata structures for assembled conversation context."""

from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True, slots=True)
class ContextMetadata:
    """Diagnostic metadata describing an assembled context payload."""

    session_id: UUID
    history_message_count: int
    estimated_tokens: int
    budget_tokens: int | None
