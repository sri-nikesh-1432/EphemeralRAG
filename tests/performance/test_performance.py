"""Lightweight performance sanity tests."""

from __future__ import annotations

import time

from ephemeralrag import Config, CustomRAGAdapter, EphemeralRAG, RAGResponse


async def test_throughput_baseline_for_100_sessions_and_1000_turns() -> None:
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer="ok"))
    cfg = Config(session={"auto_cleanup": False, "max_sessions": 500})

    start = time.perf_counter()
    async with EphemeralRAG(config=cfg) as mem:
        sessions = [mem.create_session() for _ in range(100)]
        for s in sessions:
            for i in range(10):
                await s.ask(f"turn {i}", rag=adapter)
    elapsed = time.perf_counter() - start

    # 1,000 full-history turns should complete well under 2 seconds in Python
    assert elapsed < 2.0
