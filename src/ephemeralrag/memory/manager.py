"""Memory manager coordinating volatile store operations."""

from __future__ import annotations

from typing import Sequence
from uuid import UUID

from ephemeralrag.config.settings import MemoryConfig
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.memory.store import InMemoryMessageStore


class MemoryManager:
    """High-level coordinator for volatile per-session conversation memory."""

    def __init__(self, config: MemoryConfig | None = None) -> None:
        self._config = config or MemoryConfig()
        self._store = InMemoryMessageStore(config=self._config)

    @property
    def store(self) -> InMemoryMessageStore:
        return self._store

    def allocate_session(self, session_id: UUID) -> None:
        """Allocate an isolated memory space for a newly created session."""
        self._store.init_session(session_id)

    def append(self, session_id: UUID, message: ConversationMessage) -> None:
        """Append a message to the session's isolated history."""
        self._store.append_message(session_id, message)

    def get_history(self, session_id: UUID) -> Sequence[ConversationMessage]:
        """Retrieve the complete ordered history for ``session_id``."""
        return self._store.get_history(session_id)

    def get_message_count(self, session_id: UUID) -> int:
        """Return the number of messages stored for ``session_id``."""
        return self._store.get_message_count(session_id)

    def clear_session(self, session_id: UUID) -> int:
        """Clear all messages for ``session_id`` without destroying the session."""
        return self._store.clear_history(session_id)

    def release_session(self, session_id: UUID) -> int:
        """Delete all memory belonging to ``session_id``."""
        return self._store.delete_session_memory(session_id)

    def estimated_total_bytes(self) -> int:
        """Return total estimated bytes across all active sessions."""
        return self._store.estimated_total_bytes()

    def total_message_count(self) -> int:
        """Return total messages across all active sessions."""
        return self._store.total_message_count()
