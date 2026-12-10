"""In-process session registry tracking active states and terminal tombstones."""

from __future__ import annotations

from collections import OrderedDict
from typing import Literal
from uuid import UUID

from ephemeralrag.core.session import ConversationState

TerminalReason = Literal["closed", "expired"]


class SessionRegistry:
    """Stores active ``ConversationState`` objects and lightweight terminal statuses.

    Terminal tombstones store only the UUID and status (``'closed'`` or ``'expired'``)
    with zero conversation content, allowing explicit error differentiation without
    retaining any message data.
    """

    def __init__(self, max_tombstones: int = 50_000) -> None:
        self._active: dict[UUID, ConversationState] = {}
        self._tombstones: OrderedDict[UUID, TerminalReason] = OrderedDict()
        self._max_tombstones = max_tombstones

    def register(self, state: ConversationState) -> None:
        self._active[state.session_id] = state
        self._tombstones.pop(state.session_id, None)

    def get_active(self, session_id: UUID) -> ConversationState | None:
        return self._active.get(session_id)

    def get_terminal_reason(self, session_id: UUID) -> TerminalReason | None:
        return self._tombstones.get(session_id)

    def mark_terminal(self, session_id: UUID, reason: TerminalReason) -> ConversationState | None:
        state = self._active.pop(session_id, None)
        if state is not None:
            state.status = reason
        self._tombstones[session_id] = reason
        self._tombstones.move_to_end(session_id)
        while len(self._tombstones) > self._max_tombstones:
            self._tombstones.popitem(last=False)
        return state

    def list_active(self) -> list[ConversationState]:
        return list(self._active.values())

    def active_count(self) -> int:
        return len(self._active)

    def clear_all_active(self) -> list[ConversationState]:
        states = list(self._active.values())
        for state in states:
            self.mark_terminal(state.session_id, "closed")
        return states
