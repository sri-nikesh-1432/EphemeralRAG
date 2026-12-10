"""Deterministic 11-step query and response lifecycle executor."""

from __future__ import annotations

import asyncio
import time
from uuid import UUID

from ephemeralrag.adapters.base import RAGAdapter, validate_adapter, validate_response
from ephemeralrag.context.assembler import ContextAssembler
from ephemeralrag.core.exceptions import (
    AdapterExecutionError,
    EphemeralRAGError,
    SessionClosedError,
)
from ephemeralrag.core.context import ObservabilityEmitter
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.core.response import RAGResponse
from ephemeralrag.sessions.manager import SessionManager


class TurnLifecycleExecutor:
    """Executes a single conversational RAG turn with strict ordering and isolation."""

    def __init__(
        self,
        session_manager: SessionManager,
        assembler: ContextAssembler,
        observability: ObservabilityEmitter,
    ) -> None:
        self._sessions = session_manager
        self._assembler = assembler
        self._obs = observability

    async def execute_turn(
        self,
        session_id: UUID,
        query: str,
        rag: RAGAdapter,
        *,
        owner_id: str | None = None,
        budget_tokens: int | None = None,
    ) -> RAGResponse:
        # Validate adapter upfront before acquiring locks
        adapter = validate_adapter(rag)

        # Validate session existence, expiration, and ownership
        state = self._sessions.get_session(session_id, owner_id=owner_id)

        async with self._sessions.locks.acquire(session_id):
            # Re-validate under lock in case session closed/expired while waiting
            state = self._sessions.get_session(session_id, owner_id=owner_id)
            if state.status != "active":
                raise SessionClosedError(
                    f"Session {session_id} is no longer active.",
                    session_id=session_id,
                )

            mem_start = time.perf_counter()
            history = self._sessions.memory.get_history(session_id)
            assembled = self._assembler.assemble(
                session_id=session_id,
                query=query,
                history=history,
                budget_tokens=budget_tokens,
            )
            mem_ms = (time.perf_counter() - mem_start) * 1000.0
            self._obs.emit(
                "memory_read",
                session_id=session_id,
                duration_ms=mem_ms,
                message_count=len(history),
            )

            adapter_start = time.perf_counter()
            try:
                raw_response = await adapter.generate(assembled.query, assembled.history)
                response = validate_response(raw_response)
            except asyncio.CancelledError:
                self._obs.emit(
                    "turn_cancelled",
                    session_id=session_id,
                    error_type="CancelledError",
                )
                raise
            except EphemeralRAGError as exc:
                self._obs.emit(
                    "adapter_error",
                    session_id=session_id,
                    error_type=type(exc).__name__,
                )
                self._handle_failed_turn(session_id, assembled.query)
                raise
            except Exception as exc:
                self._obs.emit(
                    "adapter_error",
                    session_id=session_id,
                    error_type=type(exc).__name__,
                )
                self._handle_failed_turn(session_id, assembled.query)
                raise AdapterExecutionError(
                    f"RAG adapter raised {type(exc).__name__}: {exc}",
                    cause=exc,
                ) from exc

            adapter_ms = (time.perf_counter() - adapter_start) * 1000.0
            self._obs.emit(
                "adapter_invoke",
                session_id=session_id,
                duration_ms=adapter_ms,
            )

            # Append user message and successful assistant response in strict order
            now_wall = self._sessions.clock.now()
            user_msg = ConversationMessage(
                role="user",
                content=assembled.query,
                timestamp=now_wall,
            )
            assistant_msg = ConversationMessage(
                role="assistant",
                content=response.answer,
                timestamp=self._sessions.clock.now(),
            )
            self._sessions.memory.append(session_id, user_msg)
            self._sessions.memory.append(session_id, assistant_msg)
            self._sessions.touch_session(state)

            return response

    def _handle_failed_turn(self, session_id: UUID, query: str) -> None:
        policy = self._sessions.get_session(session_id).configuration.memory_cfg.failed_turn_policy
        if policy == "retain_user":
            user_msg = ConversationMessage(
                role="user",
                content=query,
                timestamp=self._sessions.clock.now(),
            )
            self._sessions.memory.append(session_id, user_msg)
