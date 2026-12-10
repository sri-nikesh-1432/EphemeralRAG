"""Opt-in, privacy-preserving observability emitter for EphemeralRAG."""

from __future__ import annotations

import logging
from typing import Any
from uuid import UUID

from ephemeralrag.config.settings import ObservabilityConfig


class ObservabilityEmitter:
    """Emits privacy-preserving lifecycle and timing logs when explicitly enabled.

    Never logs conversation message contents, prompts, retrieved documents,
    or credentials.
    """

    def __init__(self, config: ObservabilityConfig | None = None) -> None:
        self._config = config or ObservabilityConfig()
        self._logger = logging.getLogger(self._config.logger_name)

    @property
    def enabled(self) -> bool:
        return self._config.enabled

    def emit(
        self,
        event: str,
        *,
        session_id: UUID | str | None = None,
        duration_ms: float | None = None,
        error_type: str | None = None,
        **safe_fields: Any,
    ) -> None:
        """Log a structured event containing only safe metadata."""
        if not self._config.enabled:
            return

        payload: dict[str, Any] = {"event": event}
        if session_id is not None:
            payload["session_id"] = str(session_id)
        if duration_ms is not None and self._config.include_timings:
            payload["duration_ms"] = round(duration_ms, 3)
        if error_type is not None:
            payload["error_type"] = error_type
        payload.update(safe_fields)

        level = logging.WARNING if error_type else logging.INFO
        self._logger.log(level, "ephemeralrag.%s %s", event, payload, extra={"ephemeralrag": payload})
