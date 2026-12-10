"""Strict session isolation and adversarial access tests."""

from __future__ import annotations

import uuid

import pytest

from ephemeralrag import (
    Config,
    CustomRAGAdapter,
    EphemeralRAG,
    RAGResponse,
    SessionNotFoundError,
    SessionOwnershipError,
)


async def test_multi_user_sessions_never_leak_history() -> None:
    async def echo_rag(query: str, history) -> RAGResponse:
        joined = " | ".join(m.content for m in history)
        return RAGResponse(answer=f"q={query};prior={joined}")

    adapter = CustomRAGAdapter(echo_rag)
    async with EphemeralRAG() as mem:
        alice = mem.create_session(owner_id="alice")
        bob = mem.create_session(owner_id="bob")
        carol = mem.create_session(owner_id="carol")

        await alice.ask("Alice secret project Apollo", rag=adapter)
        await bob.ask("Bob secret project Borealis", rag=adapter)
        r_carol = await carol.ask("Carol query", rag=adapter)

        assert "Apollo" not in r_carol.answer
        assert "Borealis" not in r_carol.answer

        r_alice_2 = await alice.ask("Follow-up for Alice", rag=adapter)
        assert "Apollo" in r_alice_2.answer
        assert "Borealis" not in r_alice_2.answer
        assert "Carol" not in r_alice_2.answer

        # Closing Bob's session leaves Alice and Carol intact
        await bob.close()
        assert len(alice.get_history()) == 4
        assert len(carol.get_history()) == 2


async def test_adversarial_guessed_and_substituted_session_ids() -> None:
    cfg = Config(security={"isolate_sessions": True, "require_ownership": True})
    async with EphemeralRAG(config=cfg) as mem:
        alice = mem.create_session(owner_id="alice")
        adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer="secret"))
        await alice.ask("Top secret", rag=adapter)

        # Guessed random UUID
        with pytest.raises(SessionNotFoundError):
            mem.get_session(uuid.uuid4(), owner_id="attacker")

        # Substituted valid session ID with wrong owner
        with pytest.raises(SessionOwnershipError):
            mem.get_session(alice.session_id, owner_id="attacker")

        # Metadata API never exposes message content
        meta_list = mem.active_sessions()
        assert len(meta_list) == 1
        assert not hasattr(meta_list[0], "messages")
