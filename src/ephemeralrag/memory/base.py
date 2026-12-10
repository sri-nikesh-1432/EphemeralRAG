"""Base protocol for volatile memory stores."""

from __future__ import annotations

from typing import Protocol, Sequence, runtime_checkable
from uuid import UUID

from ephemeralrag.core.message import ConversationMessage


@runtime_checkable
class MemoryStore(Protocol):
    """Protocol for EphemeralRAG's volatile, session-isolated message stores."""

    def init_session(self, session_id: UUID) -> None:
        """Allocate an isolated memory space for ``session_id``."""
        ...

    def append_message(self, session_id: UUID, message: ConversationMessage) -> None:
        """Append a message to ``session_id``'s isolated history."""
        ...

    def get_history(self, session_id: UUID) -> Sequence[ConversationMessage]:
        """Return an immutable ordered view of ``session_id``'s full history."""
        ...

    def get_message_count(self, session_id: UUID) -> int:
        """Return the number of messages stored for ``session_id``."""
        ...

    def clear_history(self, session_id: UUID) -> int:
        """Clear all messages for ``session_id`` while keeping the session active.

        Returns:
            Number of messages removed.
        """
        ...

    def delete_session_memory(self, session_id: UUID) -> int:
        """Remove ``session_id``'s entire memory space from the store.

        Returns:
            Number of messages removed.
        """
        ...

    def estimated_total_bytes(self) -> int:
        """Return estimated RAM footprint in bytes across all active sessions."""
        ...
