"""Optional LangChain adapter for EphemeralRAG."""

from __future__ import annotations

import asyncio
from typing import Any, Sequence

from ephemeralrag.core.exceptions import AdapterError, MalformedResponseError
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.core.response import RAGResponse


def _to_langchain_messages(history: Sequence[ConversationMessage]) -> list[Any]:
    """Convert EphemeralRAG messages to LangChain BaseMessage objects if available."""
    try:
        from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
    except ImportError as exc:
        raise AdapterError(
            "LangChainAdapter requires 'langchain-core'. "
            "Install with: pip install ephemeralrag[langchain]"
        ) from exc

    converted: list[Any] = []
    for msg in history:
        if msg.role == "user":
            converted.append(HumanMessage(content=msg.content))
        elif msg.role == "assistant":
            converted.append(AIMessage(content=msg.content))
        elif msg.role == "system":
            converted.append(SystemMessage(content=msg.content))
    return converted


class LangChainAdapter:
    """Adapter connecting EphemeralRAG to a LangChain Runnable or chain.

    Supports any LangChain object implementing ``ainvoke(payload)`` or ``invoke(payload)``.
    The payload dictionary includes ``query_key`` (default ``"input"``) and
    ``history_key`` (default ``"chat_history"``).
    """

    def __init__(
        self,
        chain: Any,
        *,
        query_key: str = "input",
        history_key: str = "chat_history",
        answer_key: str = "answer",
        sources_key: str = "context",
        use_lc_messages: bool = True,
    ) -> None:
        if chain is None or (not hasattr(chain, "ainvoke") and not hasattr(chain, "invoke")):
            raise TypeError(
                "LangChainAdapter requires a chain/runnable with 'ainvoke' or 'invoke'."
            )
        self._chain = chain
        self._query_key = query_key
        self._history_key = history_key
        self._answer_key = answer_key
        self._sources_key = sources_key
        self._use_lc_messages = use_lc_messages

    def _format_history(self, history: Sequence[ConversationMessage]) -> list[Any]:
        if self._use_lc_messages:
            return _to_langchain_messages(history)
        return [{"role": m.role, "content": m.content} for m in history]

    async def generate(
        self,
        query: str,
        history: Sequence[ConversationMessage],
    ) -> RAGResponse:
        payload = {
            self._query_key: query,
            self._history_key: self._format_history(history),
        }
        if hasattr(self._chain, "ainvoke"):
            raw = await self._chain.ainvoke(payload)
        else:
            raw = await asyncio.to_thread(self._chain.invoke, payload)

        return self._normalize_output(raw)

    def _normalize_output(self, raw: Any) -> RAGResponse:
        if isinstance(raw, str):
            return RAGResponse(answer=raw)
        if hasattr(raw, "content") and isinstance(raw.content, str):
            return RAGResponse(answer=raw.content)
        if isinstance(raw, dict):
            answer = raw.get(self._answer_key) or raw.get("result") or raw.get("output")
            if not isinstance(answer, str):
                raise MalformedResponseError(
                    f"LangChain chain output dict missing string answer under "
                    f"{self._answer_key!r}, 'result', or 'output'."
                )
            sources = raw.get(self._sources_key) or raw.get("source_documents")
            if sources is not None and not isinstance(sources, list):
                sources = list(sources)
            return RAGResponse(answer=answer, sources=sources)
        raise MalformedResponseError(
            f"Unsupported LangChain output type: {type(raw).__name__}."
        )
