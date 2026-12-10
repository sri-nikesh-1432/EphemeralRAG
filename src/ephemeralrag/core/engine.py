"""Public EphemeralRAG engine and SessionHandle API."""

from __future__ import annotations

from typing import Any, Sequence
from uuid import UUID

from ephemeralrag.adapters.base import RAGAdapter
from ephemeralrag.config.settings import Config
from ephemeralrag.context.assembler import ContextAssembler
from ephemeralrag.core.context import ObservabilityEmitter
from ephemeralrag.core.lifecycle import TurnLifecycleExecutor
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.core.response import RAGResponse
from ephemeralrag.core.session import SessionMetadata
from ephemeralrag.sessions.manager import SessionManager
from ephemeralrag.utils.clock import Clock


class SessionHandle:
    """Developer-facing handle to a single isolated conversation session."""

    def __init__(
        self,
        *,
        session_id: UUID,
        owner_id: str | None,
        session_manager: SessionManager,
        executor: TurnLifecycleExecutor,
        observability: ObservabilityEmitter,
    ) -> None:
        self._session_id = session_id
        self._owner_id = owner_id
        self._sessions = session_manager
        self._executor = executor
        self._obs = observability

    @property
    def session_id(self) -> UUID:
        """Unique cryptographically generated identifier for this session."""
        return self._session_id

    async def ask(
        self,
        query: str,
        *,
        rag: RAGAdapter,
        budget_tokens: int | None = None,
    ) -> RAGResponse:
        """Execute a full-history conversational RAG turn for this session."""
        return await self._executor.execute_turn(
            self._session_id,
            query,
            rag,
            owner_id=self._owner_id,
            budget_tokens=budget_tokens,
        )

    def get_history(self) -> Sequence[ConversationMessage]:
        """Return an immutable ordered view of this session's full history."""
        self._sessions.get_session(self._session_id, owner_id=self._owner_id)
        return self._sessions.memory.get_history(self._session_id)

    def metadata(self) -> SessionMetadata:
        """Return safe, message-free metadata for this session."""
        return self._sessions.get_metadata(self._session_id, owner_id=self._owner_id)

    async def clear(self) -> int:
        """Clear this session's message history while keeping the session active."""
        removed = await self._sessions.clear_session(
            self._session_id, owner_id=self._owner_id
        )
        self._obs.emit(
            "session_cleared",
            session_id=self._session_id,
            messages_removed=removed,
        )
        return removed

    async def close(self) -> int:
        """Explicitly close this session and release its volatile memory."""
        removed = await self._sessions.close_session(
            self._session_id, owner_id=self._owner_id
        )
        self._obs.emit(
            "session_closed",
            session_id=self._session_id,
            messages_removed=removed,
        )
        return removed

    async def __aenter__(self) -> SessionHandle:
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        try:
            await self.close()
        except Exception:
            pass


class EphemeralRAG:
    """RAM-only, session-isolated conversational memory engine for RAG applications."""

    def __init__(
        self,
        config: Config | None = None,
        *,
        clock: Clock | None = None,
    ) -> None:
        self._config = config or Config()
        self._obs = ObservabilityEmitter(self._config.observability_cfg)
        self._sessions = SessionManager(config=self._config, clock=clock)
        self._assembler = ContextAssembler(
            default_budget_tokens=self._config.memory_cfg.context_budget_tokens
        )
        self._executor = TurnLifecycleExecutor(
            session_manager=self._sessions,
            assembler=self._assembler,
            observability=self._obs,
        )

    @property
    def config(self) -> Config:
        """Return the validated effective configuration."""
        return self._config

    def create_session(self, *, owner_id: str | None = None) -> SessionHandle:
        """Create a new isolated conversation session in volatile RAM."""
        state = self._sessions.create_session(owner_id=owner_id)
        self._obs.emit("session_created", session_id=state.session_id)
        return SessionHandle(
            session_id=state.session_id,
            owner_id=owner_id,
            session_manager=self._sessions,
            executor=self._executor,
            observability=self._obs,
        )

    def get_session(
        self,
        session_id: UUID | str,
        *,
        owner_id: str | None = None,
    ) -> SessionHandle:
        """Retrieve a handle to an existing active session."""
        state = self._sessions.get_session(session_id, owner_id=owner_id)
        return SessionHandle(
            session_id=state.session_id,
            owner_id=owner_id,
            session_manager=self._sessions,
            executor=self._executor,
            observability=self._obs,
        )

    def active_sessions(self) -> list[SessionMetadata]:
        """Return safe metadata for all active sessions (never exposes messages)."""
        return self._sessions.active_sessions()

    async def cleanup(self) -> int:
        """Expire and remove all inactive sessions whose TTL has elapsed."""
        expired_count = await self._sessions.cleanup()
        if expired_count > 0:
            self._obs.emit("sessions_expired", count=expired_count)
        return expired_count

    async def close_all(self) -> int:
        """Close all active sessions, stop background cleanup, and release RAM."""
        closed_count = await self._sessions.close_all()
        if closed_count > 0:
            self._obs.emit("sessions_closed_all", count=closed_count)
        return closed_count

    def stats(self) -> dict[str, Any]:
        """Return safe runtime statistics without exposing any conversation content."""
        sessions = self._sessions.active_sessions()
        return {
            "storage_mode": self._config.storage,
            "active_sessions": len(sessions),
            "total_messages": self._sessions.memory.total_message_count(),
            "estimated_memory_bytes": self._sessions.memory.estimated_total_bytes(),
        }

    async def __aenter__(self) -> EphemeralRAG:
        return self

    async def __aexit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        await self.close_all()
