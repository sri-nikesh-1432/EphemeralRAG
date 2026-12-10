"""First-class custom RAG adapter wrapping any sync or async Python pipeline."""

from __future__ import annotations

import asyncio
import inspect
from typing import Any, Awaitable, Callable, Sequence

from ephemeralrag.core.exceptions import MalformedResponseError
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.core.response import RAGResponse

PipelineCallable = Callable[
    [str, Sequence[ConversationMessage]],
    RAGResponse | str | Awaitable[RAGResponse | str],
]


class CustomRAGAdapter:
    """Wraps any user-supplied Python RAG function or coroutine as a ``RAGAdapter``.

    Example::

        async def my_pipeline(query: str, history: Sequence[ConversationMessage]) -> str:
            return f"Answered {query} with {len(history)} prior messages"

        adapter = CustomRAGAdapter(my_pipeline)
    """

    def __init__(self, handler: PipelineCallable) -> None:
        if not callable(handler):
            raise TypeError(
                f"CustomRAGAdapter handler must be callable, got {type(handler).__name__}."
            )
        self._handler = handler

    async def generate(
        self,
        query: str,
        history: Sequence[ConversationMessage],
    ) -> RAGResponse:
        if inspect.iscoroutinefunction(self._handler):
            raw: Any = await self._handler(query, history)
        else:
            raw = await asyncio.to_thread(self._handler, query, history)
            if inspect.isawaitable(raw):
                raw = await raw

        if isinstance(raw, RAGResponse):
            return raw
        if isinstance(raw, str):
            return RAGResponse(answer=raw)
        raise MalformedResponseError(
            f"CustomRAGAdapter handler returned {type(raw).__name__}; "
            "expected RAGResponse or str."
        )
