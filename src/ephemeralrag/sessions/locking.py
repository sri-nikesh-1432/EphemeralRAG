"""Per-session async locking for deterministic same-session ordering."""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from typing import AsyncIterator
from uuid import UUID


class PerSessionLockRegistry:
    """Maintains independent ``asyncio.Lock`` objects keyed by session ID.

    Different sessions never contend on the same lock, allowing full concurrency
    across distinct conversations while serializing turns within a single session.
    """

    def __init__(self, enabled: bool = True) -> None:
        self._enabled = enabled
        self._locks: dict[UUID, asyncio.Lock] = {}

    def get_lock(self, session_id: UUID) -> asyncio.Lock:
        lock = self._locks.get(session_id)
        if lock is None:
            lock = asyncio.Lock()
            self._locks[session_id] = lock
        return lock

    @asynccontextmanager
    async def acquire(self, session_id: UUID) -> AsyncIterator[None]:
        """Acquire the per-session lock if locking is enabled."""
        if not self._enabled:
            yield
            return
        lock = self.get_lock(session_id)
        async with lock:
            yield

    def remove(self, session_id: UUID) -> None:
        """Remove the lock entry for a closed or expired session."""
        self._locks.pop(session_id, None)

    def clear(self) -> None:
        """Remove all lock entries."""
        self._locks.clear()
