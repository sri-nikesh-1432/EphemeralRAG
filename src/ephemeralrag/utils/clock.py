"""Clock utilities separating monotonic elapsed time from wall-clock timestamps."""

from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Protocol, runtime_checkable


@runtime_checkable
class Clock(Protocol):
    """Protocol providing both monotonic and wall-clock time."""

    def monotonic(self) -> float:
        """Return a monotonic timestamp in seconds for elapsed-time calculations."""
        ...

    def now(self) -> datetime:
        """Return a timezone-aware UTC datetime for externally visible timestamps."""
        ...


class SystemClock:
    """Default production clock backed by ``time.monotonic`` and UTC ``datetime.now``."""

    def monotonic(self) -> float:
        return time.monotonic()

    def now(self) -> datetime:
        return datetime.now(timezone.utc)


class ManualClock:
    """Deterministic controllable clock for unit and lifecycle tests."""

    def __init__(
        self,
        initial_monotonic: float = 0.0,
        initial_wall: datetime | None = None,
    ) -> None:
        self._monotonic = initial_monotonic
        self._wall = initial_wall or datetime(2026, 1, 1, 0, 0, 0, tzinfo=timezone.utc)

    def monotonic(self) -> float:
        return self._monotonic

    def now(self) -> datetime:
        return self._wall

    def advance(self, seconds: float) -> None:
        """Advance both monotonic and wall clocks by ``seconds``."""
        if seconds < 0:
            raise ValueError("Cannot advance clock backwards.")
        from datetime import timedelta

        self._monotonic += seconds
        self._wall = self._wall + timedelta(seconds=seconds)
