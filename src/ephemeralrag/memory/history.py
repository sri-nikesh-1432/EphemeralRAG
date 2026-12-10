"""Isolated per-session conversation history container."""

from __future__ import annotations

from typing import Sequence

from ephemeralrag.core.message import ConversationMessage


class ConversationHistory:
    """Isolated, ordered message collection belonging to a single session."""

    __slots__ = ("_messages", "_estimated_bytes")

    def __init__(self) -> None:
        self._messages: list[ConversationMessage] = []
        self._estimated_bytes: int = 0

    def append(self, message: ConversationMessage, msg_bytes: int | None = None) -> None:
        """Append an immutable message and update byte accounting."""
        size = msg_bytes if msg_bytes is not None else message.estimated_bytes()
        self._messages.append(message)
        self._estimated_bytes += size

    def snapshot(self) -> Sequence[ConversationMessage]:
        """Return an immutable tuple snapshot of ordered messages."""
        return tuple(self._messages)

    def __len__(self) -> int:
        return len(self._messages)

    @property
    def estimated_bytes(self) -> int:
        return self._estimated_bytes

    def clear(self) -> int:
        """Remove all messages from this session's history and return count."""
        count = len(self._messages)
        self._messages.clear()
        self._estimated_bytes = 0
        return count
