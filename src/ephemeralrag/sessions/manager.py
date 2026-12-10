"""Session lifecycle manager coordinating creation, retrieval, isolation, and cleanup."""

from __future__ import annotations

from uuid import UUID

from ephemeralrag.config.settings import Config
from ephemeralrag.core.exceptions import (
    MaxSessionsExceededError,
    SessionClosedError,
    SessionExpiredError,
    SessionNotFoundError,
)
from ephemeralrag.core.session import ConversationState, SessionMetadata
from ephemeralrag.memory.manager import MemoryManager
from ephemeralrag.sessions.cleanup import TTLCleanupManager
from ephemeralrag.sessions.locking import PerSessionLockRegistry
from ephemeralrag.sessions.ownership import validate_session_ownership
from ephemeralrag.sessions.registry import SessionRegistry
from ephemeralrag.utils.clock import Clock, SystemClock
from ephemeralrag.utils.identifiers import generate_secure_uuid, parse_session_id


class SessionManager:
    """Manages active sessions, TTL expiration, locking, and memory deallocation."""

    def __init__(
        self,
        config: Config | None = None,
        memory_manager: MemoryManager | None = None,
        clock: Clock | None = None,
    ) -> None:
        self._config = config or Config()
        self._memory = memory_manager or MemoryManager(self._config.memory_cfg)
        self._clock: Clock = clock or SystemClock()
        self._registry = SessionRegistry()
        self._locks = PerSessionLockRegistry(
            enabled=self._config.concurrency_cfg.per_session_lock
        )
        self._cleanup_mgr = TTLCleanupManager(
            cleanup_fn=self.cleanup,
            interval_seconds=self._config.session_cfg.cleanup_interval,
            enabled=self._config.session_cfg.auto_cleanup,
        )

    @property
    def memory(self) -> MemoryManager:
        return self._memory

    @property
    def locks(self) -> PerSessionLockRegistry:
        return self._locks

    @property
    def clock(self) -> Clock:
        return self._clock

    def _is_expired(self, state: ConversationState) -> bool:
        elapsed = self._clock.monotonic() - state.last_activity_monotonic
        return elapsed >= self._config.session_cfg.ttl

    def _expire_session(self, session_id: UUID) -> None:
        self._registry.mark_terminal(session_id, "expired")
        self._memory.release_session(session_id)
        self._locks.remove(session_id)

    def create_session(self, *, owner_id: str | None = None) -> ConversationState:
        """Allocate a fresh, isolated session with a CSPRNG UUID."""
        self._cleanup_mgr.ensure_started()

        # Reclaim any expired sessions before checking max_sessions limit
        self.cleanup_sync()

        if self._registry.active_count() >= self._config.session_cfg.max_sessions:
            raise MaxSessionsExceededError(
                f"Maximum active sessions ({self._config.session_cfg.max_sessions}) reached."
            )

        if self._config.security_cfg.require_ownership and not owner_id:
            from ephemeralrag.core.exceptions import SessionOwnershipError

            raise SessionOwnershipError(
                "owner_id is required when security.require_ownership is enabled."
            )

        session_id = generate_secure_uuid()
        now_wall = self._clock.now()
        now_mono = self._clock.monotonic()

        state = ConversationState(
            session_id=session_id,
            created_at=now_wall,
            last_activity=now_wall,
            created_monotonic=now_mono,
            last_activity_monotonic=now_mono,
            configuration=self._config,
            status="active",
            owner_id=owner_id,
        )
        self._memory.allocate_session(session_id)
        self._registry.register(state)
        return state

    def get_session(
        self,
        session_id: UUID | str,
        *,
        owner_id: str | None = None,
    ) -> ConversationState:
        """Retrieve an active session, validating existence, expiration, and ownership."""
        parsed_id = parse_session_id(session_id)
        state = self._registry.get_active(parsed_id)

        if state is None:
            reason = self._registry.get_terminal_reason(parsed_id)
            if reason == "expired":
                raise SessionExpiredError(
                    f"Session {parsed_id} has expired due to inactivity.",
                    session_id=parsed_id,
                )
            if reason == "closed":
                raise SessionClosedError(
                    f"Session {parsed_id} was explicitly closed.",
                    session_id=parsed_id,
                )
            raise SessionNotFoundError(
                f"Session {parsed_id} does not exist.",
                session_id=parsed_id,
            )

        if self._is_expired(state):
            self._expire_session(parsed_id)
            raise SessionExpiredError(
                f"Session {parsed_id} has expired due to inactivity.",
                session_id=parsed_id,
            )

        validate_session_ownership(
            state,
            owner_id,
            require_ownership=self._config.security_cfg.require_ownership,
        )
        return state

    def touch_session(self, state: ConversationState) -> None:
        """Update session activity timestamps after a turn."""
        state.last_activity = self._clock.now()
        state.last_activity_monotonic = self._clock.monotonic()

    async def close_session(
        self,
        session_id: UUID | str,
        *,
        owner_id: str | None = None,
    ) -> int:
        """Explicitly close a session and release its volatile memory.

        Returns:
            Number of messages removed.
        """
        parsed_id = parse_session_id(session_id)
        state = self.get_session(parsed_id, owner_id=owner_id)
        async with self._locks.acquire(parsed_id):
            # Re-check after acquiring lock in case of concurrent close/expire
            if self._registry.get_active(parsed_id) is None:
                return 0
            removed = self._memory.release_session(parsed_id)
            self._registry.mark_terminal(parsed_id, "closed")
            state.status = "closed"
        self._locks.remove(parsed_id)
        return removed

    async def clear_session(
        self,
        session_id: UUID | str,
        *,
        owner_id: str | None = None,
    ) -> int:
        """Clear conversation history for an active session while keeping it open."""
        parsed_id = parse_session_id(session_id)
        state = self.get_session(parsed_id, owner_id=owner_id)
        async with self._locks.acquire(parsed_id):
            if self._registry.get_active(parsed_id) is None:
                raise SessionClosedError(
                    f"Session {parsed_id} was closed before clear completed.",
                    session_id=parsed_id,
                )
            removed = self._memory.clear_session(parsed_id)
            self.touch_session(state)
            return removed

    def active_sessions(self) -> list[SessionMetadata]:
        """Return safe, message-free metadata for all currently active sessions."""
        self.cleanup_sync()
        now_mono = self._clock.monotonic()
        ttl = self._config.session_cfg.ttl
        result: list[SessionMetadata] = []
        for state in self._registry.list_active():
            elapsed = max(0.0, now_mono - state.last_activity_monotonic)
            remaining = max(0.0, ttl - elapsed)
            result.append(
                SessionMetadata(
                    session_id=state.session_id,
                    created_at=state.created_at,
                    last_activity=state.last_activity,
                    message_count=self._memory.get_message_count(state.session_id),
                    status=state.status,
                    ttl_seconds=ttl,
                    expires_in_seconds=remaining,
                )
            )
        return result

    def get_metadata(
        self,
        session_id: UUID | str,
        *,
        owner_id: str | None = None,
    ) -> SessionMetadata:
        """Return safe metadata for a single active session."""
        state = self.get_session(session_id, owner_id=owner_id)
        now_mono = self._clock.monotonic()
        ttl = self._config.session_cfg.ttl
        elapsed = max(0.0, now_mono - state.last_activity_monotonic)
        return SessionMetadata(
            session_id=state.session_id,
            created_at=state.created_at,
            last_activity=state.last_activity,
            message_count=self._memory.get_message_count(state.session_id),
            status=state.status,
            ttl_seconds=ttl,
            expires_in_seconds=max(0.0, ttl - elapsed),
        )

    def cleanup_sync(self) -> int:
        """Synchronously expire and remove all sessions whose TTL has elapsed."""
        expired_ids = [
            state.session_id
            for state in self._registry.list_active()
            if self._is_expired(state)
        ]
        for sid in expired_ids:
            self._expire_session(sid)
        return len(expired_ids)

    async def cleanup(self) -> int:
        """Expire and remove all sessions whose TTL has elapsed."""
        expired_ids = [
            state.session_id
            for state in self._registry.list_active()
            if self._is_expired(state)
        ]
        for sid in expired_ids:
            async with self._locks.acquire(sid):
                state = self._registry.get_active(sid)
                if state is not None and self._is_expired(state):
                    self._expire_session(sid)
        return len(expired_ids)

    async def close_all(self) -> int:
        """Close all active sessions, stop background cleanup, and release all memory."""
        await self._cleanup_mgr.stop()
        states = self._registry.clear_all_active()
        for state in states:
            self._memory.release_session(state.session_id)
            self._locks.remove(state.session_id)
        return len(states)
