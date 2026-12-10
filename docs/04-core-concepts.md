# Core Concepts

- **Session (`SessionHandle`)**: An isolated conversation identified by a CSPRNG UUIDv4.
- **Message (`ConversationMessage`)**: An immutable record with `id`, `role` (`user | assistant | system`), `content`, timezone-aware `timestamp`, and optional `metadata`.
- **Full-History Memory**: All messages in an active session are preserved in chronological order without silent truncation.
- **Adapter (`RAGAdapter`)**: The universal async protocol (`generate(query, history) -> RAGResponse`) bridging EphemeralRAG to your RAG pipeline.
