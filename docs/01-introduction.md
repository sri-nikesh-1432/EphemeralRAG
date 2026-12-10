# Introduction

EphemeralRAG is an open-source, RAM-only conversational memory engine for Retrieval-Augmented Generation (RAG) applications.

## What EphemeralRAG Is
- An in-process, volatile memory infrastructure layer.
- Session-isolated: every conversation gets its own `ConversationHistory`.
- Framework-independent: connects to any RAG pipeline via `RAGAdapter`.

## What EphemeralRAG Is Not
- Not a vector database, LLM provider, document loader, or chatbot UI.
- Not a persistent database or audit log.

## Philosophy
> Remember everything during the conversation. Share nothing between conversations. Persist nothing after the session ends.
