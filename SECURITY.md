# Security and Privacy Policy

EphemeralRAG is designed to minimize data retention by keeping all conversation histories exclusively in volatile application RAM. This document explains both the guarantees EphemeralRAG provides and the boundaries of what RAM-only storage can and cannot protect against.

## 1. RAM-Only Guarantees and Limitations

- **No disk persistence**: EphemeralRAG never writes conversation messages to SQLite, PostgreSQL, Redis, JSON/CSV files, or local log files. Any attempt to configure `storage` to a value other than `"memory"` raises `UnsupportedStorageError`.
- **No guaranteed physical RAM zeroing**: Python manages string and object allocation through `pymalloc` and reference counting. When a session is closed or expired, EphemeralRAG drops all references to the session's `ConversationHistory` and messages, making the memory eligible for reuse and garbage collection. However, Python does not guarantee immediate OS-level physical RAM zeroing or protection against swap files, core dumps, or privileged memory inspection.

## 2. Process-Level Isolation and Multi-Worker Scope

- **Single-process registry**: Sessions live inside the Python process that created them.
- **Multi-worker deployments**: If you deploy FastAPI/Uvicorn with multiple workers (`--workers 4`) or behind a load balancer without sticky routing, requests for the same `session_id` routed to another worker will raise `SessionNotFoundError`.

## 3. Session Identifier Security & Ownership Validation

- Session IDs are generated as UUIDv4 values backed by Python's `secrets.token_bytes(16)` CSPRNG.
- **Session IDs are not authentication credentials.** Host applications should authenticate users independently and pass `owner_id` to `create_session(owner_id=...)` and `get_session(session_id, owner_id=...)` with `SecurityConfig(require_ownership=True)`.

## 4. Browser Termination & TTL Cleanup

- Closing a browser tab is not guaranteed to deliver an unload beacon to the backend.
- EphemeralRAG uses a **monotonic clock** (`time.monotonic()`) to enforce inactivity TTL expiration (`1800s` default) regardless of whether the client sends an explicit close request.

## 5. Cloud LLM Data Transmission

- EphemeralRAG only controls local conversation memory inside your Python process.
- When your RAG adapter sends `query` and `history` to an external/cloud LLM API, that provider's own data-handling and retention policies apply. For strictly local privacy, pair EphemeralRAG with a local LLM and local vector store.

## 6. Logging and Observability Privacy

- Observability is **opt-in** (`ObservabilityConfig(enabled=False)` by default).
- When enabled, EphemeralRAG logs only safe operational metadata (`session_id`, event name, message count, duration in ms, error class name). It never logs message contents, prompts, retrieved documents, or API keys.

## Reporting a Vulnerability

Please report security issues responsibly through your project's private security contact rather than opening a public issue.
