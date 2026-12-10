"""Runnable example: Custom Python RAG pipeline integrated with EphemeralRAG."""

from __future__ import annotations

import asyncio
from typing import Sequence

from ephemeralrag import ConversationMessage, CustomRAGAdapter, EphemeralRAG, RAGResponse

# Simulated local knowledge base (your existing vector DB / retriever stays untouched)
KNOWLEDGE_BASE = {
    "ephemeralrag": (
        "EphemeralRAG is a RAM-only, session-isolated conversational memory "
        "framework for RAG applications. It stores no conversation data on disk."
    ),
    "isolation": (
        "Every session receives its own ConversationHistory object keyed by a "
        "cryptographically random UUIDv4 session ID."
    ),
}


async def my_existing_rag(
    query: str,
    history: Sequence[ConversationMessage],
) -> RAGResponse:
    """Example custom RAG pipeline that uses prior history to resolve follow-ups."""
    # Combine prior user turns to keep topic context on follow-up questions
    topic_text = " ".join([*(m.content for m in history if m.role == "user"), query]).lower()

    matched_docs = [
        text for key, text in KNOWLEDGE_BASE.items() if key in topic_text
    ]
    if not matched_docs:
        matched_docs = ["No exact knowledge base match found; answering from general context."]

    answer = (
        f"[Turn {len(history) // 2 + 1} | Prior messages: {len(history)}] "
        f"{matched_docs[0]}"
    )
    return RAGResponse(answer=answer, sources=matched_docs)


async def main() -> None:
    adapter = CustomRAGAdapter(my_existing_rag)

    async with EphemeralRAG() as memory:
        session = memory.create_session()
        print(f"Created session: {session.session_id}")

        r1 = await session.ask("What is EphemeralRAG?", rag=adapter)
        print("Q1 ->", r1.answer)

        # Follow-up question relying on prior turn in RAM
        r2 = await session.ask("How does its isolation work?", rag=adapter)
        print("Q2 ->", r2.answer)

        print(f"History length in RAM: {len(session.get_history())} messages")
        await session.close()
        print("Session closed and volatile memory released.")


if __name__ == "__main__":
    asyncio.run(main())
