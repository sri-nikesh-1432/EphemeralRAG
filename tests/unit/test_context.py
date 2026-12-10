"""Unit tests for full-history context assembly and budget enforcement."""

from __future__ import annotations

import pytest

from ephemeralrag import (
    Config,
    ContextBudgetExceededError,
    CustomRAGAdapter,
    EphemeralRAG,
    RAGResponse,
)


async def test_multi_turn_follow_up_and_pronoun_context() -> None:
    seen_histories: list[list[tuple[str, str]]] = []

    async def fake_rag(query: str, history) -> RAGResponse:
        seen_histories.append([(m.role, m.content) for m in history])
        if "Artificial Intelligence" in query:
            return RAGResponse(answer="AI is the simulation of human intelligence.")
        if "its applications" in query.lower():
            # Verify prior turn is present so the RAG pipeline can resolve "its"
            assert any("Artificial Intelligence" in m.content for m in history)
            return RAGResponse(answer="Applications of AI include healthcare and search.")
        return RAGResponse(answer=f"Turn {len(history) // 2 + 1}")

    adapter = CustomRAGAdapter(fake_rag)
    async with EphemeralRAG() as mem:
        session = mem.create_session()
        r1 = await session.ask("What is Artificial Intelligence?", rag=adapter)
        r2 = await session.ask("Give me its applications", rag=adapter)

        assert "simulation of human intelligence" in r1.answer
        assert "healthcare" in r2.answer

        # Turn 1 saw empty prior history; Turn 2 saw Turn 1's user + assistant messages
        assert seen_histories[0] == []
        assert seen_histories[1] == [
            ("user", "What is Artificial Intelligence?"),
            ("assistant", "AI is the simulation of human intelligence."),
        ]

        # Full history in RAM has 4 messages in strict chronological order, no duplicates
        full = session.get_history()
        assert len(full) == 4
        assert [m.role for m in full] == ["user", "assistant", "user", "assistant"]


async def test_long_conversation_history_is_never_silently_truncated() -> None:
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer=f"seen:{len(h)}"))
    async with EphemeralRAG() as mem:
        session = mem.create_session()
        for i in range(60):
            resp = await session.ask(f"Question {i}", rag=adapter)
            assert resp.answer == f"seen:{i * 2}"

        history = session.get_history()
        assert len(history) == 120
        assert history[0].content == "Question 0"
        assert history[-2].content == "Question 59"


async def test_context_budget_exceeded_raises_explicit_error() -> None:
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer="x" * 140))
    cfg = Config(memory={"context_budget_tokens": 50})
    async with EphemeralRAG(config=cfg) as mem:
        session = mem.create_session()
        await session.ask("Short question", rag=adapter)
        with pytest.raises(ContextBudgetExceededError) as exc_info:
            await session.ask("Follow up that clearly pushes over 50 tokens", rag=adapter)
        assert exc_info.value.estimated_tokens > 50
        assert exc_info.value.max_tokens == 50
