"""RAM-only, session-isolated in-memory message store."""

from __future__ import annotations

from typing import Sequence
from uuid import UUID

from ephemeralrag.config.settings import MemoryConfig
from ephemeralrag.core.exceptions import (
    MaxMessagesExceededError,
    MessageSizeExceededError,
    SessionNotFoundError,
    TotalMemoryLimitExceededError,
)
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.memory.history import ConversationHistory


class InMemoryMessageStore:
    """Volatile RAM-only message store with per-session isolation and limit enforcement.

    Each session is allocated its own independent ``ConversationHistory`` object.
    No global shared message list is ever used, and no data is written to disk.
    """

    def __init__(self, config: MemoryConfig | None = None) -> None:
        self._config = config or MemoryConfig()
        self._histories: dict[UUID, ConversationHistory] = {}
        self._total_bytes: int = 0

    def init_session(self, session_id: UUID) -> None:
        """Initialize an isolated ``ConversationHistory`` for ``session_id``."""
        if session_id not in self._histories:
            self._histories[session_id] = ConversationHistory()

    def _require_history(self, session_id: UUID) -> ConversationHistory:
        history = self._histories.get(session_id)
        if history is None:
            raise SessionNotFoundError(
                f"No memory space exists for session {session_id}.",
                session_id=session_id,
            )
        return history

    def append_message(self, session_id: UUID, message: ConversationMessage) -> None:
        """Append a message to ``session_id`` after validating configured limits."""
        history = self._require_history(session_id)

        msg_bytes = message.estimated_bytes()
        if msg_bytes > self._config.max_message_bytes:
            raise MessageSizeExceededError(
                f"Message size ({msg_bytes} bytes) exceeds configured limit "
                f"({self._config.max_message_bytes} bytes)."
            )

        if len(history) >= self._config.max_messages_per_session:
            raise MaxMessagesExceededError(
                f"Session {session_id} reached max_messages_per_session "
                f"({self._config.max_messages_per_session}). Full-history mode refuses "
                "to silently truncate messages."
            )

        if self._total_bytes + msg_bytes > self._config.max_total_memory_bytes:
            raise TotalMemoryLimitExceededError(
                f"Adding {msg_bytes} bytes would exceed max_total_memory_bytes "
                f"({self._config.max_total_memory_bytes} bytes)."
            )

        history.append(message, msg_bytes=msg_bytes)
        self._total_bytes += msg_bytes

    def get_history(self, session_id: UUID) -> Sequence[ConversationMessage]:
        """Return an immutable ordered snapshot of ``session_id``'s full history."""
        return self._require_history(session_id).snapshot()

    def get_message_count(self, session_id: UUID) -> int:
        """Return the number of messages stored for ``session_id``."""
        return len(self._require_history(session_id))

    def clear_history(self, session_id: UUID) -> int:
        """Clear all messages for ``session_id`` and reclaim byte accounting."""
        history = self._require_history(session_id)
        freed_bytes = history.estimated_bytes
        removed = history.clear()
        self._total_bytes = max(0, self._total_bytes - freed_bytes)
        return removed

    def delete_session_memory(self, session_id: UUID) -> int:
        """Delete ``session_id``'s memory space entirely."""
        history = self._histories.pop(session_id, None)
        if history is None:
            return 0
        freed_bytes = history.estimated_bytes
        count = len(history)
        history.clear()
        self._total_bytes = max(0, self._total_bytes - freed_bytes)
        return count

    def estimated_total_bytes(self) -> int:
        """Return estimated RAM footprint in bytes across all active sessions."""
        return self._total_bytes

    def total_message_count(self) -> int:
        """Return total number of messages across all sessions in the store."""
        return sum(len(h) for h in self._histories.values())

    def session_count(self) -> int:
        """Return number of session memory spaces currently allocated."""
        return len(self._histories)
