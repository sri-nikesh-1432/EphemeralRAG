"""Sample knowledge base RAG adapter for the EphemeralRAG demo backend."""

from __future__ import annotations

import re
from typing import Sequence

from ephemeralrag import ConversationMessage, CustomRAGAdapter, RAGResponse

SAMPLE_KNOWLEDGE_BASE: list[dict[str, str]] = [
    {
        "id": "rag-overview",
        "title": "Retrieval-Augmented Generation (RAG)",
        "content": (
            "Retrieval-Augmented Generation (RAG) combines information retrieval with "
            "language generation to provide answers grounded in external knowledge. "
            "Its main components are document ingestion, chunking, embeddings, "
            "retrieval, context construction, and LLM generation."
        ),
    },
    {
        "id": "ai-overview",
        "title": "Artificial Intelligence",
        "content": (
            "Artificial Intelligence (AI) enables machines to perform tasks that "
            "typically require human reasoning, such as perception, search, and "
            "decision-making. Common applications include healthcare diagnostics, "
            "transportation, education, finance, and software engineering."
        ),
    },
    {
        "id": "ml-overview",
        "title": "Machine Learning",
        "content": (
            "Machine Learning is a subfield of AI where models learn patterns from "
            "data rather than following explicit rules. Applications include spam "
            "filtering, recommendation systems, fraud detection, and forecasting."
        ),
    },
    {
        "id": "python-overview",
        "title": "Python",
        "content": (
            "Python is a high-level, readable programming language widely used for "
            "AI, data science, web backends, and automation. Its advantages include "
            "clear syntax, rich ecosystem libraries, and strong async support."
        ),
    },
    {
        "id": "vector-db",
        "title": "Vector Databases",
        "content": (
            "Vector databases store dense numerical embeddings of text chunks and "
            "support fast similarity search (such as cosine similarity) to retrieve "
            "relevant context for RAG pipelines."
        ),
    },
    {
        "id": "ephemeralrag",
        "title": "EphemeralRAG",
        "content": (
            "EphemeralRAG is a RAM-only, session-isolated conversational memory "
            "engine for Python RAG applications. It keeps full conversation history "
            "in volatile memory during a session and discards it on close or TTL expiry."
        ),
    },
]

_STOP = {"the", "a", "an", "is", "are", "what", "how", "why", "its", "of", "in", "to", "and"}


def _tokens(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return {w for w in words if len(w) > 1 and w not in _STOP}


def build_demo_adapter(custom_docs: list[dict[str, str]] | None = None) -> CustomRAGAdapter:
    """Create a deterministic demo RAGAdapter over the sample + uploaded docs."""
    corpus = [*SAMPLE_KNOWLEDGE_BASE, *(custom_docs or [])]

    async def _pipeline(query: str, history: Sequence[ConversationMessage]) -> RAGResponse:
        prior_user = [m.content for m in history if m.role == "user"]
        # Contextualize retrieval query using prior user turns in this session only
        contextual_text = " ".join([*prior_user[-2:], query])
        q_tokens = _tokens(contextual_text)

        scored: list[tuple[int, dict[str, str]]] = []
        for doc in corpus:
            d_tokens = _tokens(f"{doc['title']} {doc['content']}")
            overlap = len(q_tokens & d_tokens)
            scored.append((overlap, doc))

        scored.sort(key=lambda item: item[0], reverse=True)
        best_score, best_doc = scored[0]

        if best_score == 0:
            answer = (
                f"[Demo Knowledge Base | {len(history)} prior messages in RAM] "
                f"No exact match found for '{query}'. Ask about RAG, AI, Machine Learning, "
                "Python, Vector Databases, EphemeralRAG, or upload your own document."
            )
            sources = []
        else:
            context_note = (
                f" (Resolved with {len(history)} prior messages from this session's RAM.)"
                if history
                else ""
            )
            answer = f"{best_doc['content']}{context_note}"
            sources = [{"id": best_doc["id"], "title": best_doc["title"], "score": best_score}]

        return RAGResponse(
            answer=answer,
            sources=sources,
            metadata={"mode": "demo_knowledge_base", "history_received": len(history)},
        )

    return CustomRAGAdapter(_pipeline)
