"""Shared input validation helpers."""

from __future__ import annotations

from typing import Literal

MessageRole = Literal["user", "assistant", "system"]
VALID_ROLES: frozenset[str] = frozenset({"user", "assistant", "system"})


def validate_role(role: str) -> MessageRole:
    """Validate that a message role is one of ``user``, ``assistant``, or ``system``."""
    if role not in VALID_ROLES:
        raise ValueError(
            f"Invalid message role {role!r}. Expected one of: user, assistant, system."
        )
    return role  # type: ignore[return-value]


def validate_non_empty_text(value: str, field_name: str = "query") -> str:
    """Validate that a string is non-empty after stripping whitespace."""
    if not isinstance(value, str):
        raise TypeError(f"{field_name} must be a str, got {type(value).__name__}.")
    if not value.strip():
        raise ValueError(f"{field_name} must not be empty or whitespace-only.")
    return value
