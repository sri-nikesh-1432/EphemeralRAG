# Changelog

All notable changes to EphemeralRAG will be documented in this file.

## [0.1.0] - 2026-12-10

### Added
- Core `EphemeralRAG` and `SessionHandle` async API.
- RAM-only, session-isolated `InMemoryMessageStore` and `ConversationHistory`.
- Monotonic-clock `SessionManager` with `TTLCleanupManager`, `PerSessionLockRegistry`, and `owner_id` validation.
- `ContextAssembler` with full-history preservation and explicit `ContextBudgetExceededError` checks.
- Universal `RAGAdapter` protocol, `CustomRAGAdapter`, and optional `LangChainAdapter`, `LlamaIndexAdapter`, and `HaystackAdapter`.
- Typed `Config` system rejecting non-memory storage backends.
- Opt-in, privacy-preserving `ObservabilityEmitter`.
- Full `ephemeralrag` CLI (`doctor`, `info`, `config show`, `benchmark`, `test`, `examples`, `inspect`).
- Automated pytest suite, reproducible benchmarks, runnable integration examples, and documentation website.
