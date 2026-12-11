# EphemeralRAG

**Give your RAG application a memory. Not a database.**

[![Python >=3.10](https://img.shields.io/badge/python-%3E%3D3.10-blue.svg)](https://www.python.org/downloads/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Status: Beta](https://img.shields.io/badge/status-beta-orange.svg)](#status)

EphemeralRAG is a lightweight, local-first, RAM-only conversational memory framework for Retrieval-Augmented Generation (RAG) applications.

> **Core Philosophy:** Remember everything during the conversation. Share nothing between conversations. Persist nothing after the session ends.

---

## Problem Statement

Adding multi-turn conversational memory to a RAG pipeline typically forces developers into one of two compromises:
1. Wiring up a persistent database (SQLite, PostgreSQL, Redis) and managing schema migrations, retention policies, and privacy compliance for temporary chats.
2. Hand-rolling global dictionaries that leak state across concurrent users, lack TTL cleanup, and break on concurrent turns.

EphemeralRAG solves this by acting as an independent, **in-process volatile memory infrastructure layer** that sits in front of your existing RAG pipeline without touching your vector database or LLM provider.

---

## Key Features

- **RAM-Only Storage**: All messages live strictly in volatile application memory. Persistent backends (`sqlite`, `postgres`, `redis`, etc.) are explicitly rejected.
- **Strict Session Isolation**: Each session allocates its own independent `ConversationHistory` object keyed by a CSPRNG UUIDv4 identifier.
- **Full-History Context**: Preserves complete ordered conversation history in RAM without silent truncation or hidden summarization.
- **Explicit Context-Budget Validation**: Distinguishes RAM retention from LLM context-window limits and raises `ContextBudgetExceededError` rather than silently dropping messages.
- **Per-Session Concurrency**: Independent sessions execute concurrently while same-session requests serialize deterministically via per-session async locks.
- **Automatic TTL Cleanup**: Monotonic-clock inactivity expiration (`1800s` default) plus explicit `close()` and `close_all()` teardown.
- **Framework-Independent Adapters**: Universal `RAGAdapter` protocol with first-class `CustomRAGAdapter` and optional `LangChainAdapter`, `LlamaIndexAdapter`, and `HaystackAdapter`.

---

## Architecture

```text
APPLICATION INTERFACE
         │
         ▼
EPHEMERALRAG PUBLIC API (EphemeralRAG / SessionHandle)
         │
         ▼
SESSION MANAGEMENT ENGINE
  ├── Session Registry (Active States + Terminal Tombstones)
  ├── Session Isolation & Ownership Validation
  ├── Lifecycle Manager & Monotonic TTL Cleanup
  └── Per-Session Async Locking
         │
         ▼
VOLATILE MEMORY ENGINE (RAM-Only)
  ├── InMemoryMessageStore
  ├── Isolated ConversationHistory per Session
  └── Memory & Message Limit Enforcement
         │
         ▼
CONTEXT ASSEMBLER ──► UNIVERSAL RAG ADAPTER ──► YOUR EXISTING RAG PIPELINE
```

---

## Installation

```bash
pip install ephemeralrag
```

For local development from source:

```bash
git clone https://github.com/sri-nikesh-1432/EphemeralRAG.git
cd EphemeralRAG
pip install -e ".[dev]"
```

Optional framework extras:

```bash
pip install "ephemeralrag[langchain]"
pip install "ephemeralrag[llamaindex]"
pip install "ephemeralrag[haystack]"
```

---

## Quick Start

```python
import asyncio
from ephemeralrag import CustomRAGAdapter, EphemeralRAG, RAGResponse

async def my_rag_pipeline(query: str, history) -> RAGResponse:
    # Connect your existing retriever + LLM here
    return RAGResponse(
        answer=f"Answered '{query}' with {len(history)} prior messages in RAM.",
        sources=["doc_1.pdf"],
    )

async def main() -> None:
    adapter = CustomRAGAdapter(my_rag_pipeline)

    async with EphemeralRAG() as memory:
        session = memory.create_session()

        r1 = await session.ask("What is Artificial Intelligence?", rag=adapter)
        print(r1.answer)

        r2 = await session.ask("Give me its applications", rag=adapter)
        print(r2.answer)

        await session.close()

asyncio.run(main())
```

---

## What You Can Import (`from ephemeralrag import ...`)

Everything you need for daily usage is exported directly from the top-level `ephemeralrag` package:

```python
from ephemeralrag import (
    EphemeralRAG,
    SessionHandle,
    CustomRAGAdapter,
    RAGAdapter,
    RAGResponse,
    ConversationMessage,
    SessionMetadata,
    Config,
)
```

### Core Engine, Sessions & Adapters

| Import | Category | What It Is Used For |
| :--- | :--- | :--- |
| `EphemeralRAG` | Engine | Main RAM-only memory manager (`create_session()`, `get_session()`, `active_sessions()`, `cleanup()`, `close_all()`, `stats()`). |
| `SessionHandle` | Session | Handle for a single conversation (`ask()`, `get_history()`, `metadata()`, `clear()`, `close()`). |
| `CustomRAGAdapter` | Adapter | Wraps any sync or async Python RAG function `(query, history) -> RAGResponse \| str`. |
| `RAGAdapter` | Protocol | Structural protocol (`async def generate(query, history) -> RAGResponse`) for custom adapter classes. |
| `LangChainAdapter` | Optional Adapter | Import from `ephemeralrag.adapters.langchain` to wrap LangChain `Runnable` chains (`ainvoke`/`invoke`). |
| `LlamaIndexAdapter` | Optional Adapter | Import from `ephemeralrag.adapters.llamaindex` to wrap LlamaIndex `ChatEngine` or `QueryEngine`. |
| `HaystackAdapter` | Optional Adapter | Import from `ephemeralrag.adapters.haystack` to wrap Haystack `Pipeline` or `AsyncPipeline`. |

### Data Models

| Import | What It Is Used For |
| :--- | :--- |
| `RAGResponse` | Standardized adapter return object with `answer: str`, `sources: list \| None`, and `metadata: dict`. |
| `ConversationMessage` | Immutable message record (`id`, `role`, `content`, `timestamp`, `metadata`) passed inside `history`. |
| `SessionMetadata` | Safe, message-free session metadata (`session_id`, `created_at`, `last_activity`, `message_count`, `status`, `ttl_seconds`, `expires_in_seconds`). |
| `ConversationState` | Internal per-session state container (`session_id`, `messages`, `status`, `configuration`). |

### Configuration Classes

| Import | What It Is Used For |
| :--- | :--- |
| `Config` | Top-level validated config (accepts `dict` or typed sections; rejects non-`"memory"` storage). |
| `SessionConfig` | Configures `ttl`, `auto_cleanup`, `cleanup_interval`, and `max_sessions`. |
| `MemoryConfig` | Configures `max_messages_per_session`, `max_message_bytes`, `max_total_memory_bytes`, `context_budget_tokens`, and `failed_turn_policy`. |
| `SecurityConfig` | Enforces `isolate_sessions=True` and optional `require_ownership`. |
| `ConcurrencyConfig` | Configures `per_session_lock` for deterministic same-session turn ordering. |
| `ObservabilityConfig` | Opt-in, content-free lifecycle and timing logging (`enabled`, `logger_name`, `include_timings`). |

### Structured Exceptions

| Exception | When It Is Raised |
| :--- | :--- |
| `EphemeralRAGError` | Base class for all EphemeralRAG exceptions. |
| `ConfigurationError`, `UnsupportedStorageError` | Invalid config values or attempting a persistent storage backend (e.g., `sqlite`, `redis`). |
| `InvalidSessionIdError`, `SessionNotFoundError` | Malformed UUID or unknown `session_id`. |
| `SessionExpiredError`, `SessionClosedError` | Reusing an expired or explicitly closed session. |
| `SessionOwnershipError` | Missing or mismatched `owner_id`. |
| `MaxSessionsExceededError` | Active sessions reached `session.max_sessions`. |
| `MaxMessagesExceededError`, `MessageSizeExceededError`, `TotalMemoryLimitExceededError` | Configured RAM or message limits exceeded. |
| `ContextBudgetExceededError`, `InvalidMessageError` | Context exceeds `context_budget_tokens` or message structure is invalid. |
| `InvalidAdapterError`, `AdapterExecutionError`, `MalformedResponseError` | Invalid adapter object, upstream adapter error, or non-`RAGResponse` output. |

---

## How to Use EphemeralRAG (Step-by-Step)

EphemeralRAG does **not** ingest documents or replace your vector database. Your existing ingestion, embeddings, retriever, and LLM stay in your application:

1. **Keep your existing RAG pipeline & vector DB untouched** (documents are indexed into FAISS, Chroma, Pinecone, Qdrant, etc. as usual).
2. **Wrap your RAG function with an adapter** (`CustomRAGAdapter`, `LangChainAdapter`, `LlamaIndexAdapter`, or `HaystackAdapter`). EphemeralRAG passes `(query, history)` to it on every turn.
3. **Create one session per conversation** with `memory.create_session(owner_id=...)` and call `await session.ask(query, rag=adapter)` for each turn.
4. **End or let the session expire**: `await session.close()` (or automatic TTL after `1800s` of inactivity) drops the session's conversation from RAM.

### Core Methods Reference

| Method | Called On | What It Does |
| :--- | :--- | :--- |
| `memory.create_session(owner_id=None)` | `EphemeralRAG` | Allocates a new isolated RAM session with a CSPRNG UUIDv4. |
| `memory.get_session(session_id, owner_id=None)` | `EphemeralRAG` | Retrieves an active session (validates existence, TTL, and ownership). |
| `memory.active_sessions()` | `EphemeralRAG` | Lists `SessionMetadata` for active sessions without exposing messages. |
| `await memory.cleanup()` | `EphemeralRAG` | Expires and frees inactive sessions whose TTL has elapsed. |
| `await memory.close_all()` | `EphemeralRAG` | Closes all active sessions and stops background cleanup. |
| `memory.stats()` | `EphemeralRAG` | Returns safe RAM stats (`active_sessions`, `total_messages`, `estimated_memory_bytes`). |
| `await session.ask(query, rag=adapter, budget_tokens=None)` | `SessionHandle` | Runs the 11-step turn lifecycle, passes full prior `history`, and stores the turn in RAM. |
| `session.get_history()` | `SessionHandle` | Returns an immutable ordered tuple of `ConversationMessage` objects. |
| `session.metadata()` | `SessionHandle` | Returns `SessionMetadata` (counts, timestamps, remaining TTL). |
| `await session.clear()` | `SessionHandle` | Clears messages for this session while keeping the session open. |
| `await session.close()` | `SessionHandle` | Closes this session and releases its volatile memory. |

---

## Session Isolation Example

```python
async with EphemeralRAG() as memory:
    alice = memory.create_session(owner_id="alice")
    bob = memory.create_session(owner_id="bob")

    await alice.ask("Explain project Apollo", rag=adapter)
    await bob.ask("Explain Python asyncio", rag=adapter)

    # Alice's history contains only Apollo; Bob's contains only asyncio
    assert len(alice.get_history()) == 2
    assert len(bob.get_history()) == 2
```

---

## Configuration

```python
from ephemeralrag import Config, EphemeralRAG

config = Config(
    storage="memory",
    session={
        "ttl": 1800,
        "auto_cleanup": True,
        "cleanup_interval": 60,
        "max_sessions": 10_000,
    },
    memory={
        "mode": "full_history",
        "preserve_order": True,
        "max_messages_per_session": 10_000,
        "max_message_bytes": 1_048_576,
        "max_total_memory_bytes": 536_870_912,
        "context_budget_tokens": None,
        "failed_turn_policy": "discard",
    },
    security={
        "isolate_sessions": True,
        "require_ownership": False,
    },
    concurrency={
        "per_session_lock": True,
    },
)

memory = EphemeralRAG(config=config)
```

---

## CLI

```bash
ephemeralrag --help
ephemeralrag --version
ephemeralrag doctor
ephemeralrag info
ephemeralrag config show
ephemeralrag benchmark
ephemeralrag test
ephemeralrag examples
ephemeralrag inspect
```

---

## Framework Integrations

- **Custom Python Pipelines** (core): `CustomRAGAdapter`
- **LangChain** (optional): `LangChainAdapter`
- **LlamaIndex** (optional): `LlamaIndexAdapter`
- **Haystack** (optional): `HaystackAdapter`
- **FastAPI & Streamlit**: See `examples/fastapi/` and `examples/streamlit/`

---

## Security Considerations & Limitations

- **Single-process scope**: In-memory sessions are local to one Python process and are not shared across multiple server workers or replicas.
- **Process restart**: All active sessions are lost when the process restarts.
- **RAM erasure**: Closing a session removes Python references so memory can be reclaimed, but Python's garbage collector and OS virtual memory do not guarantee cryptographic zeroing of physical RAM.
- **Session ownership**: Session IDs are not authentication credentials; enable `require_ownership=True` and validate `owner_id` in multi-user apps.

See [SECURITY.md](SECURITY.md) for the full security and privacy model.

---

## Testing & Benchmarks

Run the automated test suite:

```bash
pytest
```

Run reproducible local benchmarks:

```bash
python benchmarks/run_benchmarks.py --sessions 100 --turns 5 25
```

---

## Contributing & License

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

Licensed under the [MIT License](LICENSE).
