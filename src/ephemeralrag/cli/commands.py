"""Real command implementations for the EphemeralRAG CLI."""

from __future__ import annotations

import asyncio
import importlib
import importlib.metadata
import json
import platform
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

from ephemeralrag import Config, EphemeralRAG, __version__
from ephemeralrag.adapters.custom import CustomRAGAdapter
from ephemeralrag.cli.display import Display
from ephemeralrag.core.response import RAGResponse


def cmd_doctor(display: Display, as_json: bool = False) -> int:
    """Verify Python version, package installation, core imports, config, and optional adapters."""
    checks: list[dict[str, Any]] = []
    all_required_ok = True

    # 1. Python version
    py_ver = platform.python_version()
    py_ok = sys.version_info >= (3, 10)
    all_required_ok &= py_ok
    checks.append({
        "name": "Python version",
        "required": True,
        "ok": py_ok,
        "detail": f"{py_ver} ({'>=3.10 required' if py_ok else 'upgrade to >=3.10'})",
    })

    # 2. Package installation metadata
    try:
        dist_ver = importlib.metadata.version("ephemeralrag")
        pkg_ok = True
        pkg_detail = f"ephemeralrag {dist_ver} installed"
    except importlib.metadata.PackageNotFoundError:
        pkg_ok = True  # Running from source tree is still valid if importable
        pkg_detail = f"source mode ({__version__}, editable install recommended)"
    checks.append({
        "name": "Package metadata",
        "required": True,
        "ok": pkg_ok,
        "detail": pkg_detail,
    })

    # 3. Core imports
    core_modules = [
        "ephemeralrag.core.engine",
        "ephemeralrag.memory.store",
        "ephemeralrag.sessions.manager",
        "ephemeralrag.context.assembler",
        "ephemeralrag.adapters.custom",
    ]
    imports_ok = True
    failed_mod = ""
    for mod in core_modules:
        try:
            importlib.import_module(mod)
        except Exception as exc:
            imports_ok = False
            failed_mod = f"{mod}: {exc}"
            break
    all_required_ok &= imports_ok
    checks.append({
        "name": "Core imports",
        "required": True,
        "ok": imports_ok,
        "detail": "all core modules importable" if imports_ok else failed_mod,
    })

    # 4. Configuration validation
    try:
        cfg = Config()
        cfg_ok = cfg.storage == "memory"
        cfg_detail = f"storage={cfg.storage}, ttl={cfg.session_cfg.ttl}s"
    except Exception as exc:
        cfg_ok = False
        cfg_detail = str(exc)
    all_required_ok &= cfg_ok
    checks.append({
        "name": "Default configuration",
        "required": True,
        "ok": cfg_ok,
        "detail": cfg_detail,
    })

    # 5. Async runtime compatibility
    try:
        async def _probe() -> bool:
            async with EphemeralRAG() as mem:
                s = mem.create_session()
                return len(mem.active_sessions()) == 1 and s.session_id is not None

        rt_ok = asyncio.run(_probe())
        rt_detail = "asyncio session lifecycle verified"
    except Exception as exc:
        rt_ok = False
        rt_detail = str(exc)
    all_required_ok &= rt_ok
    checks.append({
        "name": "Runtime compatibility",
        "required": True,
        "ok": rt_ok,
        "detail": rt_detail,
    })

    # 6. Optional integrations
    optional_pkgs = [
        ("langchain-core", "langchain_core", "ephemeralrag[langchain]"),
        ("llama-index-core", "llama_index.core", "ephemeralrag[llamaindex]"),
        ("haystack-ai", "haystack", "ephemeralrag[haystack]"),
        ("fastapi", "fastapi", "ephemeralrag[fastapi]"),
        ("streamlit", "streamlit", "ephemeralrag[streamlit]"),
    ]
    for label, mod_name, extra in optional_pkgs:
        try:
            importlib.import_module(mod_name)
            checks.append({
                "name": f"Optional: {label}",
                "required": False,
                "ok": True,
                "detail": "available",
            })
        except ImportError:
            checks.append({
                "name": f"Optional: {label}",
                "required": False,
                "ok": None,
                "detail": f"not installed (install via pip install {extra})",
            })

    if as_json:
        print(json.dumps({"healthy": all_required_ok, "checks": checks}, indent=2))
    else:
        display.header(f"EphemeralRAG Doctor (v{__version__})")
        for c in checks:
            display.status_line(c["ok"], c["name"], c["detail"])
        print()
        if all_required_ok:
            print(display.green("All required checks passed."))
        else:
            print(display.red("One or more required checks failed."))

    return 0 if all_required_ok else 1


def cmd_info(display: Display, as_json: bool = False) -> int:
    """Display framework version, storage mode, capabilities, and adapters."""
    info = {
        "name": "EphemeralRAG",
        "version": __version__,
        "python": platform.python_version(),
        "storage_mode": "memory (RAM-only, volatile)",
        "capabilities": [
            "session-isolated in-memory storage",
            "full-history conversation management",
            "per-session async locking",
            "monotonic TTL expiration and cleanup",
            "configurable memory and context-budget limits",
            "opt-in privacy-preserving observability",
        ],
        "adapters": {
            "core": ["CustomRAGAdapter", "RAGAdapter (Protocol)"],
            "optional": ["LangChainAdapter", "LlamaIndexAdapter", "HaystackAdapter"],
        },
    }
    if as_json:
        print(json.dumps(info, indent=2))
        return 0

    display.header(f"EphemeralRAG v{__version__}")
    display.kv("Python", info["python"])
    display.kv("Storage Mode", info["storage_mode"])
    display.kv("Core Adapters", ", ".join(info["adapters"]["core"]))
    display.kv("Optional Adapters", ", ".join(info["adapters"]["optional"]))
    print("\n  Capabilities:")
    for cap in info["capabilities"]:
        print(f"    - {cap}")
    return 0


def cmd_config_show(display: Display, as_json: bool = False) -> int:
    """Display the effective default configuration without secrets."""
    cfg = Config().to_safe_dict()
    if as_json:
        print(json.dumps(cfg, indent=2))
        return 0

    display.header("EphemeralRAG Effective Default Configuration")
    print(json.dumps(cfg, indent=2))
    return 0


def cmd_inspect(display: Display, as_json: bool = False) -> int:
    """Show safe runtime/session statistics without exposing message content."""
    # In CLI process, instantiate a fresh engine to report baseline runtime state
    engine = EphemeralRAG()
    stats = engine.stats()
    stats["note"] = (
        "Inspects current process state only. EphemeralRAG stores sessions in "
        "process-local RAM; no message content is ever exposed."
    )
    if as_json:
        print(json.dumps(stats, indent=2))
        return 0

    display.header("EphemeralRAG Runtime Inspection")
    display.kv("Storage Mode", str(stats["storage_mode"]))
    display.kv("Active Sessions", str(stats["active_sessions"]))
    display.kv("Total Messages", str(stats["total_messages"]))
    display.kv("Estimated RAM (bytes)", str(stats["estimated_memory_bytes"]))
    print(f"\n  {display.dim(stats['note'])}")
    return 0


def cmd_benchmark(
    display: Display,
    *,
    sessions: int = 200,
    turns: int = 10,
    export_path: str | None = None,
) -> int:
    """Run reproducible local RAM-memory benchmarks and optionally export JSON."""

    async def _run() -> dict[str, Any]:
        adapter = CustomRAGAdapter(
            lambda q, h: RAGResponse(answer=f"ok:{len(h)}:{q[:16]}")
        )
        engine = EphemeralRAG(
            Config(session={"auto_cleanup": False, "max_sessions": max(sessions + 10, 1000)})
        )

        # 1. Session creation latency
        t0 = time.perf_counter()
        handles = [engine.create_session() for _ in range(sessions)]
        create_s = time.perf_counter() - t0

        # 2. Multi-turn ask (insertion + history retrieval + context assembly)
        t1 = time.perf_counter()
        for h in handles:
            for turn_idx in range(turns):
                await h.ask(f"Question {turn_idx} about EphemeralRAG", rag=adapter)
        ask_s = time.perf_counter() - t1

        # 3. History retrieval latency
        t2 = time.perf_counter()
        for h in handles:
            _ = h.get_history()
        read_s = time.perf_counter() - t2

        stats_before_close = engine.stats()

        # 4. Close all cleanup latency
        t3 = time.perf_counter()
        closed = await engine.close_all()
        close_s = time.perf_counter() - t3

        total_turns = sessions * turns
        return {
            "environment": {
                "python": platform.python_version(),
                "platform": platform.platform(),
                "ephemeralrag_version": __version__,
            },
            "workload": {
                "sessions": sessions,
                "turns_per_session": turns,
                "total_turns": total_turns,
            },
            "results": {
                "session_create_total_ms": round(create_s * 1000, 3),
                "session_create_per_op_us": round((create_s / sessions) * 1_000_000, 2),
                "turn_ask_total_ms": round(ask_s * 1000, 3),
                "turn_ask_per_op_us": round((ask_s / total_turns) * 1_000_000, 2),
                "history_read_total_ms": round(read_s * 1000, 3),
                "history_read_per_op_us": round((read_s / sessions) * 1_000_000, 2),
                "close_all_total_ms": round(close_s * 1000, 3),
                "sessions_closed": closed,
                "peak_estimated_memory_bytes": stats_before_close["estimated_memory_bytes"],
            },
        }

    report = asyncio.run(_run())
    res = report["results"]

    display.header(f"EphemeralRAG Benchmark ({sessions} sessions x {turns} turns)")
    display.kv("Python / Platform", f"{report['environment']['python']} on {platform.system()}")
    display.kv("Session Create", f"{res['session_create_total_ms']} ms ({res['session_create_per_op_us']} us/session)")
    display.kv("Turn Ask (full-hist)", f"{res['turn_ask_total_ms']} ms ({res['turn_ask_per_op_us']} us/turn)")
    display.kv("History Retrieval", f"{res['history_read_total_ms']} ms ({res['history_read_per_op_us']} us/session)")
    display.kv("Close All Cleanup", f"{res['close_all_total_ms']} ms ({res['sessions_closed']} sessions)")
    display.kv("Peak Est. RAM", f"{res['peak_estimated_memory_bytes']} bytes")

    if export_path:
        out = Path(export_path)
        out.write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(f"\n  Exported benchmark report to {out}")

    return 0


def cmd_test(display: Display) -> int:
    """Run the pytest suite in the current workspace."""
    tests_dir = Path.cwd() / "tests"
    if not tests_dir.exists():
        print(display.red("No 'tests/' directory found in current working directory."))
        return 1
    display.header("Running EphemeralRAG Test Suite")
    proc = subprocess.run([sys.executable, "-m", "pytest", str(tests_dir)], check=False)
    return proc.returncode


def cmd_examples(display: Display) -> int:
    """List available integration examples."""
    examples = [
        ("custom_rag", "examples/custom_rag/basic_rag.py", "Custom Python RAG pipeline with full-history follow-ups"),
        ("fastapi", "examples/fastapi/app.py", "FastAPI multi-user REST API with session ownership"),
        ("streamlit", "examples/streamlit/app.py", "Streamlit interactive chat app with RAM-only memory"),
        ("langchain", "examples/langchain/rag_chain.py", "LangChain Runnable integration via LangChainAdapter"),
        ("llamaindex", "examples/llamaindex/query_engine.py", "LlamaIndex engine integration via LlamaIndexAdapter"),
        ("haystack", "examples/haystack/pipeline.py", "Haystack pipeline integration via HaystackAdapter"),
    ]
    display.header("EphemeralRAG Integration Examples")
    rows = []
    for name, rel_path, desc in examples:
        exists = "yes" if (Path.cwd() / rel_path).exists() else "template"
        rows.append([name, rel_path, exists, desc])
    display.table(["Example", "Path", "Present", "Description"], rows)
    return 0
