"""Unit tests for session creation, retrieval, closure, expiration, and ownership."""

from __future__ import annotations

import uuid

import pytest

from ephemeralrag import (
    Config,
    EphemeralRAG,
    InvalidSessionIdError,
    MaxSessionsExceededError,
    SessionClosedError,
    SessionExpiredError,
    SessionNotFoundError,
    SessionOwnershipError,
)
from ephemeralrag.utils.clock import ManualClock


async def test_session_ids_are_unique_and_retrievable() -> None:
    async with EphemeralRAG() as mem:
        s1 = mem.create_session()
        s2 = mem.create_session()
        assert s1.session_id != s2.session_id
        assert s1.session_id.version == 4

        fetched = mem.get_session(str(s1.session_id))
        assert fetched.session_id == s1.session_id
        assert len(mem.active_sessions()) == 2


async def test_closed_session_cannot_be_reused_or_resurrected() -> None:
    async with EphemeralRAG() as mem:
        s = mem.create_session()
        sid = s.session_id
        await s.close()

        with pytest.raises(SessionClosedError):
            mem.get_session(sid)


async def test_expired_session_rejected_and_not_resurrected() -> None:
    clock = ManualClock()
    cfg = Config(session={"ttl": 30.0, "auto_cleanup": False})
    async with EphemeralRAG(config=cfg, clock=clock) as mem:
        s = mem.create_session()
        sid = s.session_id
        clock.advance(31.0)

        with pytest.raises(SessionExpiredError):
            mem.get_session(sid)


async def test_invalid_and_unknown_session_ids() -> None:
    async with EphemeralRAG() as mem:
        with pytest.raises(InvalidSessionIdError):
            mem.get_session("not-a-uuid")
        with pytest.raises(SessionNotFoundError):
            mem.get_session(uuid.uuid4())


async def test_session_ownership_enforcement() -> None:
    cfg = Config(security={"isolate_sessions": True, "require_ownership": True})
    async with EphemeralRAG(config=cfg) as mem:
        with pytest.raises(SessionOwnershipError):
            mem.create_session()

        s = mem.create_session(owner_id="user-alice")
        assert mem.get_session(s.session_id, owner_id="user-alice").session_id == s.session_id

        with pytest.raises(SessionOwnershipError):
            mem.get_session(s.session_id, owner_id="user-bob")


async def test_max_sessions_limit() -> None:
    cfg = Config(session={"max_sessions": 2, "auto_cleanup": False})
    async with EphemeralRAG(config=cfg) as mem:
        mem.create_session()
        mem.create_session()
        with pytest.raises(MaxSessionsExceededError):
            mem.create_session()
