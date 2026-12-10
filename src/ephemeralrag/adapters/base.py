"""Universal RAGAdapter protocol and runtime validation helpers."""

from __future__ import annotations

import inspect
from typing import Any, Protocol, Sequence, runtime_checkable

from ephemeralrag.core.exceptions import InvalidAdapterError, MalformedResponseError
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.core.response import RAGResponse


@runtime_checkable
class RAGAdapter(Protocol):
    """Universal adapter protocol connecting EphemeralRAG to any RAG pipeline."""

    async def generate(
        self,
        query: str,
        history: Sequence[ConversationMessage],
    ) -> RAGResponse:
        """Generate a RAG response given the current query and full prior history."""
        ...


def validate_adapter(adapter: Any) -> RAGAdapter:
    """Verify that ``adapter`` implements an async/callable ``generate`` method."""
    if adapter is None:
        raise InvalidAdapterError("RAG adapter cannot be None.")
    generate_fn = getattr(adapter, "generate", None)
    if generate_fn is None or not callable(generate_fn):
        raise InvalidAdapterError(
            f"Adapter {type(adapter).__name__} does not implement a callable 'generate' method."
        )
    if not inspect.iscoroutinefunction(generate_fn):
        raise InvalidAdapterError(
            f"Adapter {type(adapter).__name__}.generate must be an async method "
            "(coroutine function)."
        )
    return adapter  # type: ignore[return-value]


def validate_response(response: Any) -> RAGResponse:
    """Validate that an adapter returned a well-formed ``RAGResponse``."""
    if not isinstance(response, RAGResponse):
        raise MalformedResponseError(
            f"Adapter returned {type(response).__name__}, expected RAGResponse."
        )
    if not isinstance(response.answer, str):
        raise MalformedResponseError("RAGResponse.answer must be a string.")
    return response
