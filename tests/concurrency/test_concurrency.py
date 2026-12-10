"""Concurrency, per-session locking, cancellation, and error-recovery tests."""

from __future__ import annotations

import asyncio

import pytest

from ephemeralrag import (
    AdapterExecutionError,
    Config,
    CustomRAGAdapter,
    EphemeralRAG,
    RAGResponse,
    SessionClosedError,
)
from ephemeralrag.utils.clock import ManualClock


async def test_many_concurrent_sessions_isolated_and_fast() -> None:
    async def slow_rag(query: str, history) -> RAGResponse:
        await asyncio.sleep(0.01)
        return RAGResponse(answer=f"{query}|hist={len(history)}")

    adapter = CustomRAGAdapter(slow_rag)
    async with EphemeralRAG() as mem:
        sessions = [mem.create_session() for _ in range(25)]

        async def run_session(idx: int) -> None:
            s = sessions[idx]
            r1 = await s.ask(f"s{idx}-t1", rag=adapter)
            r2 = await s.ask(f"s{idx}-t2", rag=adapter)
            assert r1.answer == f"s{idx}-t1|hist=0"
            assert r2.answer == f"s{idx}-t2|hist=2"

        await asyncio.gather(*(run_session(i) for i in range(25)))
        assert mem.stats()["total_messages"] == 25 * 4


async def test_concurrent_requests_to_same_session_serialize_deterministically() -> None:
    observed_lengths: list[int] = []

    async def ordered_rag(query: str, history) -> RAGResponse:
        observed_lengths.append(len(history))
        await asyncio.sleep(0.01)
        return RAGResponse(answer=f"reply:{query}")

    adapter = CustomRAGAdapter(ordered_rag)
    async with EphemeralRAG() as mem:
        s = mem.create_session()
        results = await asyncio.gather(
            s.ask("first", rag=adapter),
            s.ask("second", rag=adapter),
            s.ask("third", rag=adapter),
        )
        assert len(results) == 3
        # Per-session lock ensures each turn sees the previous turn's 2 messages
        assert observed_lengths == [0, 2, 4]
        assert len(s.get_history()) == 6


async def test_cleanup_during_active_traffic() -> None:
    clock = ManualClock()
    cfg = Config(session={"ttl": 10.0, "auto_cleanup": False})
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer="ok"))

    async with EphemeralRAG(config=cfg, clock=clock) as mem:
        stale = mem.create_session()
        fresh = mem.create_session()

        clock.advance(6.0)
        await fresh.ask("keep me alive", rag=adapter)

        clock.advance(5.0)  # stale=11s (expired), fresh=5s (active)
        expired_count = await mem.cleanup()
        assert expired_count == 1
        assert len(mem.active_sessions()) == 1
        assert mem.active_sessions()[0].session_id == fresh.session_id
        assert stale.session_id != fresh.session_id


async def test_closure_during_pending_turn_and_cancellation() -> None:
    started = asyncio.Event()
    release = asyncio.Event()

    async def blocking_rag(query: str, history) -> RAGResponse:
        started.set()
        await release.wait()
        return RAGResponse(answer="done")

    adapter = CustomRAGAdapter(blocking_rag)
    async with EphemeralRAG() as mem:
        s = mem.create_session()
        ask_task = asyncio.create_task(s.ask("hello", rag=adapter))
        await started.wait()

        # Schedule close while turn is in-flight; close waits for per-session lock
        close_task = asyncio.create_task(s.close())
        await asyncio.sleep(0.01)
        release.set()

        resp = await ask_task
        assert resp.answer == "done"
        await close_task

        with pytest.raises(SessionClosedError):
            await s.ask("after close", rag=adapter)


async def test_cancellation_and_error_recovery_do_not_corrupt_history() -> None:
    async def failing_rag(query: str, history) -> RAGResponse:
        if query == "boom":
            raise RuntimeError("upstream LLM 503")
        if query == "hang":
            await asyncio.sleep(5)
        return RAGResponse(answer="healthy")

    adapter = CustomRAGAdapter(failing_rag)
    async with EphemeralRAG() as mem:
        s = mem.create_session()
        await s.ask("ok1", rag=adapter)

        with pytest.raises(AdapterExecutionError):
            await s.ask("boom", rag=adapter)

        # Default failed_turn_policy='discard' leaves only ok1 + healthy
        assert len(s.get_history()) == 2

        # Cancellation test
        task = asyncio.create_task(s.ask("hang", rag=adapter))
        await asyncio.sleep(0.01)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

        assert len(s.get_history()) == 2

        # Session remains usable after error and cancellation
        r2 = await s.ask("ok2", rag=adapter)
        assert r2.answer == "healthy"
        assert len(s.get_history()) == 4
