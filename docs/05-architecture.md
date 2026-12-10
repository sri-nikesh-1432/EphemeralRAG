# Architecture

EphemeralRAG separates session lifecycle, volatile storage, context assembly, and RAG execution:

1. **Public API (`EphemeralRAG`, `SessionHandle`)**: Entry points for session creation and `ask()`.
2. **Session Management Engine (`SessionManager`)**: Registry, isolation, ownership validation, per-session `asyncio.Lock`, and monotonic TTL cleanup.
3. **Volatile Memory Engine (`InMemoryMessageStore`, `ConversationHistory`)**: Isolated per-session message storage and limit enforcement.
4. **Context Assembler (`ContextAssembler`)**: Validates message structure, preserves order, and checks `context_budget_tokens`.
5. **Universal RAG Adapter (`RAGAdapter`)**: Invokes your existing retriever + LLM pipeline.
