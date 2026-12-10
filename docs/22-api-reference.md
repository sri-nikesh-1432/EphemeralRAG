# API Reference

## `EphemeralRAG(config=None, *, clock=None)`
- `create_session(*, owner_id=None) -> SessionHandle`
- `get_session(session_id, *, owner_id=None) -> SessionHandle`
- `active_sessions() -> list[SessionMetadata]`
- `async cleanup() -> int`
- `async close_all() -> int`
- `stats() -> dict[str, Any]`

## `SessionHandle`
- `session_id: UUID`
- `async ask(query: str, *, rag: RAGAdapter, budget_tokens=None) -> RAGResponse`
- `get_history() -> Sequence[ConversationMessage]`
- `metadata() -> SessionMetadata`
- `async clear() -> int`
- `async close() -> int`
