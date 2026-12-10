"""Lifecycle tests for TTL expiration, background cleanup, shutdown, and restart."""

from __future__ import annotations

import asyncio

import pytest

from ephemeralrag import Config, CustomRAGAdapter, EphemeralRAG, RAGResponse, SessionExpiredError
from ephemeralrag.utils.clock import ManualClock


async def test_manual_and_automatic_ttl_cleanup() -> None:
    cfg = Config(session={"ttl": 0.05, "auto_cleanup": True, "cleanup_interval": 0.02})
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer="hi"))

    async with EphemeralRAG(config=cfg) as mem:
        s = mem.create_session()
        await s.ask("hello", rag=adapter)
        assert len(mem.active_sessions()) == 1

        # Wait for automatic background cleanup loop to expire the session
        await asyncio.sleep(0.12)
        assert len(mem.active_sessions()) == 0
        assert mem.stats()["total_messages"] == 0

        with pytest.raises(SessionExpiredError):
            mem.get_session(s.session_id)


async def test_application_shutdown_close_all_releases_memory() -> None:
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer="ok"))
    mem = EphemeralRAG()
    s1 = mem.create_session()
    s2 = mem.create_session()
    await s1.ask("q1", rag=adapter)
    await s2.ask("q2", rag=adapter)

    assert mem.stats()["total_messages"] == 4
    closed = await mem.close_all()
    assert closed == 2
    assert mem.stats()["active_sessions"] == 0
    assert mem.stats()["total_messages"] == 0
    assert mem.stats()["estimated_memory_bytes"] == 0


async def test_process_restart_loses_all_ram_sessions() -> None:
    clock = ManualClock()
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer="ok"))

    mem_process_1 = EphemeralRAG(clock=clock)
    s = mem_process_1.create_session()
    await s.ask("ephemeral secret", rag=adapter)
    old_id = s.session_id

    # New EphemeralRAG instance simulates a fresh process restart
    mem_process_2 = EphemeralRAG(clock=clock)
    assert mem_process_2.active_sessions() == []
    from ephemeralrag import SessionNotFoundError

    with pytest.raises(SessionNotFoundError):
        mem_process_2.get_session(old_id)
