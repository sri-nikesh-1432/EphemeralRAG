"""Optional Haystack adapter for EphemeralRAG."""

from __future__ import annotations

import asyncio
from typing import Any, Callable, Sequence

from ephemeralrag.core.exceptions import MalformedResponseError
from ephemeralrag.core.message import ConversationMessage
from ephemeralrag.core.response import RAGResponse


class HaystackAdapter:
    """Adapter connecting EphemeralRAG to a Haystack Pipeline or AsyncPipeline."""

    def __init__(
        self,
        pipeline: Any,
        *,
        input_builder: Callable[[str, Sequence[ConversationMessage]], dict[str, Any]]
        | None = None,
        reply_extractor: Callable[[dict[str, Any]], RAGResponse] | None = None,
        query_component: str = "prompt_builder",
        answer_component: str = "llm",
    ) -> None:
        if pipeline is None or (
            not hasattr(pipeline, "run_async") and not hasattr(pipeline, "run")
        ):
            raise TypeError(
                "HaystackAdapter requires a Haystack pipeline with 'run_async' or 'run'."
            )
        self._pipeline = pipeline
        self._input_builder = input_builder
        self._reply_extractor = reply_extractor
        self._query_component = query_component
        self._answer_component = answer_component

    async def generate(
        self,
        query: str,
        history: Sequence[ConversationMessage],
    ) -> RAGResponse:
        if self._input_builder is not None:
            inputs = self._input_builder(query, history)
        else:
            inputs = {
                self._query_component: {
                    "query": query,
                    "history": [{"role": m.role, "content": m.content} for m in history],
                }
            }

        if hasattr(self._pipeline, "run_async"):
            result = await self._pipeline.run_async(inputs)
        else:
            result = await asyncio.to_thread(self._pipeline.run, inputs)

        if self._reply_extractor is not None:
            return self._reply_extractor(result)
        return self._default_extract(result)

    def _default_extract(self, result: Any) -> RAGResponse:
        if not isinstance(result, dict):
            raise MalformedResponseError(
                f"Haystack pipeline returned {type(result).__name__}, expected dict."
            )
        comp = result.get(self._answer_component, {})
        replies = comp.get("replies") if isinstance(comp, dict) else None
        if isinstance(replies, list) and replies:
            first = replies[0]
            text = first.text if hasattr(first, "text") else str(first)
            docs = result.get("retriever", {}).get("documents")
            return RAGResponse(answer=text, sources=docs)
        raise MalformedResponseError(
            f"Could not extract reply from Haystack component {self._answer_component!r}."
        )
