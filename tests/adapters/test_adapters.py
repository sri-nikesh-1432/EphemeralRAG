"""Adapter protocol, error handling, and optional framework integration tests."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from ephemeralrag import (
    AdapterExecutionError,
    CustomRAGAdapter,
    EphemeralRAG,
    InvalidAdapterError,
    MalformedResponseError,
    RAGResponse,
)
from ephemeralrag.adapters.haystack import HaystackAdapter
from ephemeralrag.adapters.langchain import LangChainAdapter
from ephemeralrag.adapters.llamaindex import LlamaIndexAdapter


async def test_custom_sync_and_async_adapters() -> None:
    sync_adapter = CustomRAGAdapter(lambda q, h: f"sync:{q}:{len(h)}")
    async_adapter = CustomRAGAdapter(
        lambda q, h: RAGResponse(answer=f"async:{q}", sources=["doc1.pdf"])
    )

    async with EphemeralRAG() as mem:
        s = mem.create_session()
        r1 = await s.ask("hello", rag=sync_adapter)
        r2 = await s.ask("world", rag=async_adapter)
        assert r1.answer == "sync:hello:0"
        assert r2.answer == "async:world"
        assert r2.sources == ["doc1.pdf"]


async def test_invalid_adapter_and_malformed_response_rejected() -> None:
    async with EphemeralRAG() as mem:
        s = mem.create_session()

        with pytest.raises(InvalidAdapterError):
            await s.ask("hi", rag="not_an_adapter")  # type: ignore[arg-type]

        class BadReturnAdapter:
            async def generate(self, query, history):
                return {"not": "a RAGResponse"}

        with pytest.raises(MalformedResponseError):
            await s.ask("hi", rag=BadReturnAdapter())  # type: ignore[arg-type]

        class ExplodingAdapter:
            async def generate(self, query, history):
                raise ValueError("bad upstream")

        with pytest.raises(AdapterExecutionError):
            await s.ask("hi", rag=ExplodingAdapter())  # type: ignore[arg-type]


async def test_langchain_adapter_with_fake_runnable() -> None:
    class FakeChain:
        async def ainvoke(self, payload):
            return {
                "answer": f"lc:{payload['input']}:hist={len(payload['chat_history'])}",
                "context": ["chunk-a"],
            }

    adapter = LangChainAdapter(FakeChain(), use_lc_messages=False)
    async with EphemeralRAG() as mem:
        s = mem.create_session()
        r1 = await s.ask("What is LC?", rag=adapter)
        r2 = await s.ask("More details", rag=adapter)
        assert r1.answer == "lc:What is LC?:hist=0"
        assert r2.answer == "lc:More details:hist=2"
        assert r2.sources == ["chunk-a"]


async def test_llamaindex_adapter_with_fake_chat_engine() -> None:
    class FakeChatEngine:
        async def achat(self, query, chat_history):
            return SimpleNamespace(
                response=f"li:{query}:hist={len(chat_history)}",
                source_nodes=["node-1"],
            )

    adapter = LlamaIndexAdapter(FakeChatEngine(), use_chat_messages=False)
    async with EphemeralRAG() as mem:
        s = mem.create_session()
        r1 = await s.ask("Hello LI", rag=adapter)
        r2 = await s.ask("Follow up", rag=adapter)
        assert r1.answer == "li:Hello LI:hist=0"
        assert r2.answer == "li:Follow up:hist=2"
        assert r2.sources == ["node-1"]


async def test_haystack_adapter_with_fake_pipeline() -> None:
    class FakePipeline:
        async def run_async(self, inputs):
            prompt_in = inputs["prompt_builder"]
            return {
                "llm": {
                    "replies": [
                        SimpleNamespace(
                            text=f"hs:{prompt_in['query']}:hist={len(prompt_in['history'])}"
                        )
                    ]
                },
                "retriever": {"documents": ["doc-x"]},
            }

    adapter = HaystackAdapter(FakePipeline())
    async with EphemeralRAG() as mem:
        s = mem.create_session()
        r1 = await s.ask("Hello Haystack", rag=adapter)
        r2 = await s.ask("Next", rag=adapter)
        assert r1.answer == "hs:Hello Haystack:hist=0"
        assert r2.answer == "hs:Next:hist=2"
        assert r2.sources == ["doc-x"]
