"""Validation and token-budget checks for conversation context."""

from __future__ import annotations

from typing import Sequence

from ephemeralrag.core.exceptions import ContextBudgetExceededError, InvalidMessageError
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.utils.validation import VALID_ROLES


def validate_history_structure(history: Sequence[ConversationMessage]) -> None:
    """Verify every message in ``history`` is a valid ``ConversationMessage``."""
    for idx, msg in enumerate(history):
        if not isinstance(msg, ConversationMessage):
            raise InvalidMessageError(
                f"History item at index {idx} is {type(msg).__name__}, "
                "expected ConversationMessage."
            )
        if msg.role not in VALID_ROLES:
            raise InvalidMessageError(
                f"History item at index {idx} has invalid role {msg.role!r}."
            )
        if not isinstance(msg.content, str):
            raise InvalidMessageError(
                f"History item at index {idx} has non-string content."
            )


def estimate_tokens(history: Sequence[ConversationMessage], current_query: str) -> int:
    """Estimate token count for ``history`` plus ``current_query``.

    Uses a deterministic ~4-characters-per-token heuristic plus 4 tokens of
    role/framing overhead per message. Adapters with exact model tokenizers
    may enforce stricter provider-specific budgets.
    """
    total = max(1, (len(current_query) + 3) // 4) + 4
    for msg in history:
        total += max(1, (len(msg.content) + 3) // 4) + 4
    return total


def validate_context_budget(
    history: Sequence[ConversationMessage],
    current_query: str,
    max_tokens: int | None,
) -> int:
    """Check whether ``history`` + ``current_query`` fits within ``max_tokens``.

    Never silently truncates history. Raises ``ContextBudgetExceededError`` when
    the configured budget is exceeded.
    """
    estimated = estimate_tokens(history, current_query)
    if max_tokens is not None and estimated > max_tokens:
        raise ContextBudgetExceededError(
            f"Assembled context (~{estimated} tokens) exceeds configured "
            f"context_budget_tokens ({max_tokens}). Full-history mode does not "
            "silently truncate messages.",
            estimated_tokens=estimated,
            max_tokens=max_tokens,
        )
    return estimated
