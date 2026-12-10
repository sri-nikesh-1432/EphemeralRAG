"""Unit tests for the RAM-only memory engine and configuration validation."""

from __future__ import annotations

import pytest

from ephemeralrag import (
    Config,
    ConfigurationError,
    ConversationMessage,
    MaxMessagesExceededError,
    MessageSizeExceededError,
    TotalMemoryLimitExceededError,
    UnsupportedStorageError,
)
from ephemeralrag.config.settings import MemoryConfig
from ephemeralrag.memory.store import InMemoryMessageStore
from ephemeralrag.utils.identifiers import generate_secure_uuid


def test_config_rejects_persistent_storage() -> None:
    for backend in ("sqlite", "postgres", "redis", "json", "disk"):
        with pytest.raises(UnsupportedStorageError):
            Config(storage=backend)


def test_config_validation_rejects_invalid_values() -> None:
    with pytest.raises(ConfigurationError):
        Config(session={"ttl": 0})
    with pytest.raises(ConfigurationError):
        Config(security={"isolate_sessions": False})
    with pytest.raises(ConfigurationError):
        Config(memory={"mode": "sliding_window"})  # type: ignore[arg-type]


def test_memory_insertion_ordering_and_immutability() -> None:
    store = InMemoryMessageStore()
    sid = generate_secure_uuid()
    store.init_session(sid)

    m1 = ConversationMessage(role="user", content="First")
    m2 = ConversationMessage(role="assistant", content="Second")
    m3 = ConversationMessage(role="user", content="Third")

    store.append_message(sid, m1)
    store.append_message(sid, m2)
    store.append_message(sid, m3)

    history = store.get_history(sid)
    assert len(history) == 3
    assert [m.content for m in history] == ["First", "Second", "Third"]
    assert [m.role for m in history] == ["user", "assistant", "user"]
    assert isinstance(history, tuple)


def test_memory_independent_allocation_and_clearing() -> None:
    store = InMemoryMessageStore()
    s1 = generate_secure_uuid()
    s2 = generate_secure_uuid()
    store.init_session(s1)
    store.init_session(s2)

    store.append_message(s1, ConversationMessage(role="user", content="Alpha"))
    store.append_message(s2, ConversationMessage(role="user", content="Beta"))

    assert [m.content for m in store.get_history(s1)] == ["Alpha"]
    assert [m.content for m in store.get_history(s2)] == ["Beta"]

    removed = store.clear_history(s1)
    assert removed == 1
    assert store.get_message_count(s1) == 0
    assert store.get_message_count(s2) == 1


def test_memory_limit_enforcement() -> None:
    # Max messages per session
    store = InMemoryMessageStore(MemoryConfig(max_messages_per_session=2))
    sid = generate_secure_uuid()
    store.init_session(sid)
    store.append_message(sid, ConversationMessage(role="user", content="1"))
    store.append_message(sid, ConversationMessage(role="assistant", content="2"))
    with pytest.raises(MaxMessagesExceededError):
        store.append_message(sid, ConversationMessage(role="user", content="3"))

    # Max message bytes
    small_msg_store = InMemoryMessageStore(MemoryConfig(max_message_bytes=100))
    sid2 = generate_secure_uuid()
    small_msg_store.init_session(sid2)
    with pytest.raises(MessageSizeExceededError):
        small_msg_store.append_message(
            sid2, ConversationMessage(role="user", content="x" * 200)
        )

    # Max total memory bytes
    tight_total_store = InMemoryMessageStore(
        MemoryConfig(max_message_bytes=200, max_total_memory_bytes=220)
    )
    sid3 = generate_secure_uuid()
    tight_total_store.init_session(sid3)
    tight_total_store.append_message(sid3, ConversationMessage(role="user", content="a" * 60))
    with pytest.raises(TotalMemoryLimitExceededError):
        tight_total_store.append_message(
            sid3, ConversationMessage(role="user", content="b" * 100)
        )
