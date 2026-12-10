"""Optional LlamaIndex adapter for EphemeralRAG."""

from __future__ import annotations

import asyncio
from typing import Any, Sequence

from ephemeralrag.core.exceptions import AdapterError, MalformedResponseError
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.core.response import RAGResponse


def _to_llamaindex_messages(history: Sequence[ConversationMessage]) -> list[Any]:
    """Convert EphemeralRAG messages to LlamaIndex ChatMessage objects."""
    try:
        from llama_index.core.llms import ChatMessage, MessageRole
    except ImportError as exc:
        raise AdapterError(
            "LlamaIndexAdapter requires 'llama-index-core'. "
            "Install with: pip install ephemeralrag[llamaindex]"
        ) from exc

    role_map = {
        "user": MessageRole.USER,
        "assistant": MessageRole.ASSISTANT,
        "system": MessageRole.SYSTEM,
    }
    return [ChatMessage(role=role_map[msg.role], content=msg.content) for msg in history]


class LlamaIndexAdapter:
    """Adapter connecting EphemeralRAG to a LlamaIndex ChatEngine or QueryEngine."""

    def __init__(self, engine: Any, *, use_chat_messages: bool = True) -> None:
        has_chat = hasattr(engine, "achat") or hasattr(engine, "chat")
        has_query = hasattr(engine, "aquery") or hasattr(engine, "query")
        if engine is None or not (has_chat or has_query):
            raise TypeError(
                "LlamaIndexAdapter requires an engine with 'achat'/'chat' or 'aquery'/'query'."
            )
        self._engine = engine
        self._use_chat_messages = use_chat_messages

    async def generate(
        self,
        query: str,
        history: Sequence[ConversationMessage],
    ) -> RAGResponse:
        if hasattr(self._engine, "achat") or hasattr(self._engine, "chat"):
            chat_history = (
                _to_llamaindex_messages(history)
                if self._use_chat_messages
                else [{"role": m.role, "content": m.content} for m in history]
            )
            if hasattr(self._engine, "achat"):
                raw = await self._engine.achat(query, chat_history=chat_history)
            else:
                raw = await asyncio.to_thread(
                    self._engine.chat, query, chat_history=chat_history
                )
        else:
            contextual_prompt = self._format_query_with_history(query, history)
            if hasattr(self._engine, "aquery"):
                raw = await self._engine.aquery(contextual_prompt)
            else:
                raw = await asyncio.to_thread(self._engine.query, contextual_prompt)

        return self._normalize_output(raw)

    @staticmethod
    def _format_query_with_history(
        query: str, history: Sequence[ConversationMessage]
    ) -> str:
        if not history:
            return query
        lines = [f"{m.role.capitalize()}: {m.content}" for m in history]
        lines.append(f"User: {query}")
        return "\n".join(lines)

    @staticmethod
    def _normalize_output(raw: Any) -> RAGResponse:
        if isinstance(raw, str):
            return RAGResponse(answer=raw)
        response_text = getattr(raw, "response", None)
        if isinstance(response_text, str):
            source_nodes = getattr(raw, "source_nodes", None)
            sources = list(source_nodes) if source_nodes is not None else None
            return RAGResponse(answer=response_text, sources=sources)
        raise MalformedResponseError(
            f"Unsupported LlamaIndex response type: {type(raw).__name__}."
        )
