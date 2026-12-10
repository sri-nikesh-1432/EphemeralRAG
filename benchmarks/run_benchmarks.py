"""Reproducible local benchmarks comparing EphemeralRAG against a raw dict baseline.

Usage:
    python benchmarks/run_benchmarks.py
    python benchmarks/run_benchmarks.py --sessions 200 --turns 25 --export results.json
"""

from __future__ import annotations

import argparse
import asyncio
import json
import platform
import time
import tracemalloc
import uuid
from pathlib import Path
from typing import Any

from ephemeralrag import Config, CustomRAGAdapter, EphemeralRAG, RAGResponse, __version__


async def benchmark_ephemeralrag(
    sessions: int,
    turns: int,
    payload_bytes: int,
) -> dict[str, Any]:
    """Measure EphemeralRAG session creation, full-history turns, reads, RAM, and cleanup."""
    query_text = "q" * payload_bytes
    answer_text = "a" * payload_bytes
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer=answer_text))
    cfg = Config(
        session={"auto_cleanup": False, "max_sessions": max(sessions + 10, 1000)},
        memory={"max_messages_per_session": max(turns * 2 + 10, 1000)},
    )

    tracemalloc.start()
    snap_start = tracemalloc.take_snapshot()

    engine = EphemeralRAG(config=cfg)
    t0 = time.perf_counter()
    handles = [engine.create_session() for _ in range(sessions)]
    create_s = time.perf_counter() - t0

    t1 = time.perf_counter()
    for h in handles:
        for _ in range(turns):
            await h.ask(query_text, rag=adapter)
    turn_s = time.perf_counter() - t1

    t2 = time.perf_counter()
    for h in handles:
        _ = h.get_history()
    read_s = time.perf_counter() - t2

    # Concurrent session throughput
    t_conc_start = time.perf_counter()
    await asyncio.gather(*(h.ask(query_text, rag=adapter) for h in handles))
    conc_s = time.perf_counter() - t_conc_start

    snap_peak = tracemalloc.take_snapshot()
    diff_stats = snap_peak.compare_to(snap_start, "lineno")
    traced_delta_bytes = sum(s.size_diff for s in diff_stats if s.size_diff > 0)
    tracemalloc.stop()

    est_bytes = engine.stats()["estimated_memory_bytes"]

    t3 = time.perf_counter()
    await engine.close_all()
    cleanup_s = time.perf_counter() - t3

    total_turns = sessions * turns
    return {
        "session_create_ms": round(create_s * 1000, 3),
        "turn_insert_and_context_ms": round(turn_s * 1000, 3),
        "per_turn_us": round((turn_s / total_turns) * 1_000_000, 2),
        "history_read_ms": round(read_s * 1000, 3),
        "concurrent_wave_ms": round(conc_s * 1000, 3),
        "cleanup_ms": round(cleanup_s * 1000, 3),
        "estimated_memory_bytes": est_bytes,
        "tracemalloc_delta_bytes": traced_delta_bytes,
    }


def benchmark_raw_dict_baseline(
    sessions: int,
    turns: int,
    payload_bytes: int,
) -> dict[str, Any]:
    """Measure a basic Python dict[UUID, list[dict]] baseline without locking/validation."""
    query_text = "q" * payload_bytes
    answer_text = "a" * payload_bytes

    tracemalloc.start()
    snap_start = tracemalloc.take_snapshot()

    store: dict[uuid.UUID, list[dict[str, str]]] = {}
    t0 = time.perf_counter()
    sids = []
    for _ in range(sessions):
        sid = uuid.uuid4()
        store[sid] = []
        sids.append(sid)
    create_s = time.perf_counter() - t0

    t1 = time.perf_counter()
    for sid in sids:
        for _ in range(turns):
            _ = list(store[sid])
            store[sid].append({"role": "user", "content": query_text})
            store[sid].append({"role": "assistant", "content": answer_text})
    turn_s = time.perf_counter() - t1

    t2 = time.perf_counter()
    for sid in sids:
        _ = tuple(store[sid])
    read_s = time.perf_counter() - t2

    snap_peak = tracemalloc.take_snapshot()
    diff_stats = snap_peak.compare_to(snap_start, "lineno")
    traced_delta_bytes = sum(s.size_diff for s in diff_stats if s.size_diff > 0)
    tracemalloc.stop()

    t3 = time.perf_counter()
    store.clear()
    cleanup_s = time.perf_counter() - t3

    total_turns = sessions * turns
    return {
        "session_create_ms": round(create_s * 1000, 3),
        "turn_insert_and_context_ms": round(turn_s * 1000, 3),
        "per_turn_us": round((turn_s / total_turns) * 1_000_000, 2),
        "history_read_ms": round(read_s * 1000, 3),
        "cleanup_ms": round(cleanup_s * 1000, 3),
        "tracemalloc_delta_bytes": traced_delta_bytes,
    }


async def run_suite(sessions: int, turns_list: list[int], payload_bytes: int) -> dict[str, Any]:
    workloads = []
    for turns in turns_list:
        eph = await benchmark_ephemeralrag(sessions, turns, payload_bytes)
        raw = benchmark_raw_dict_baseline(sessions, turns, payload_bytes)
        workloads.append(
            {
                "turns_per_session": turns,
                "ephemeralrag": eph,
                "raw_dict_baseline": raw,
            }
        )

    return {
        "environment": {
            "python": platform.python_version(),
            "platform": platform.platform(),
            "ephemeralrag_version": __version__,
        },
        "methodology": (
            "In-process measurements using time.perf_counter() and tracemalloc; "
            "no external LLM network calls; deterministic payload sizes."
        ),
        "parameters": {
            "sessions": sessions,
            "payload_bytes": payload_bytes,
            "turns_list": turns_list,
        },
        "workloads": workloads,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run EphemeralRAG reproducible benchmarks.")
    parser.add_argument("--sessions", type=int, default=100)
    parser.add_argument("--turns", type=int, nargs="+", default=[5, 25])
    parser.add_argument("--payload-bytes", type=int, default=128)
    parser.add_argument("--export", type=str, default=None)
    args = parser.parse_args()

    report = asyncio.run(run_suite(args.sessions, args.turns, args.payload_bytes))
    print(json.dumps(report, indent=2))
    if args.export:
        Path(args.export).write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
