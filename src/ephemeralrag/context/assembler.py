"""Context assembly engine for full-history RAG execution."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence
from uuid import UUID

from ephemeralrag.context.metadata import ContextMetadata
from ephemeralrag.context.validation import (
    validate_context_budget,
    validate_history_structure,
)
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.utils.validation import validate_non_empty_text


@dataclass(frozen=True, slots=True)
class AssembledContext:
    """Validated context payload ready to be passed to a RAGAdapter."""

    query: str
    history: Sequence[ConversationMessage]
    metadata: ContextMetadata


class ContextAssembler:
    """Assembles ordered full-history context payloads without silent truncation."""

    def __init__(self, default_budget_tokens: int | None = None) -> None:
        self._default_budget_tokens = default_budget_tokens

    def assemble(
        self,
        *,
        session_id: UUID,
        query: str,
        history: Sequence[ConversationMessage],
        budget_tokens: int | None = None,
    ) -> AssembledContext:
        """Validate ``query`` and ``history``, check budget, and return ``AssembledContext``.

        ``history`` contains all prior completed turns in chronological order,
        while ``query`` is the current user turn, preventing duplicate insertion.
        """
        validated_query = validate_non_empty_text(query, field_name="query")
        validate_history_structure(history)

        effective_budget = (
            budget_tokens if budget_tokens is not None else self._default_budget_tokens
        )
        estimated = validate_context_budget(history, validated_query, effective_budget)

        meta = ContextMetadata(
            session_id=session_id,
            history_message_count=len(history),
            estimated_tokens=estimated,
            budget_tokens=effective_budget,
        )
        return AssembledContext(
            query=validated_query,
            history=history,
            metadata=meta,
        )
