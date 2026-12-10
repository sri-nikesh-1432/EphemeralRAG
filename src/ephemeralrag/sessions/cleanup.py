"""Background and on-demand TTL cleanup for inactive sessions."""

from __future__ import annotations

import asyncio
from typing import Awaitable, Callable


class TTLCleanupManager:
    """Periodically invokes session expiration cleanup in the background."""

    def __init__(
        self,
        cleanup_fn: Callable[[], Awaitable[int]],
        interval_seconds: float,
        enabled: bool = True,
    ) -> None:
        self._cleanup_fn = cleanup_fn
        self._interval = interval_seconds
        self._enabled = enabled
        self._task: asyncio.Task[None] | None = None
        self._running = False

    @property
    def is_running(self) -> bool:
        return self._task is not None and not self._task.done()

    def ensure_started(self) -> None:
        """Start the background cleanup loop if enabled and an event loop is running."""
        if not self._enabled or self.is_running:
            return
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            return
        self._running = True
        self._task = loop.create_task(self._loop(), name="ephemeralrag-ttl-cleanup")

    async def _loop(self) -> None:
        try:
            while self._running:
                await asyncio.sleep(self._interval)
                if not self._running:
                    break
                await self._cleanup_fn()
        except asyncio.CancelledError:
            return

    async def stop(self) -> None:
        """Stop the background cleanup task cleanly."""
        self._running = False
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
