"""Cryptographically strong session and message identifier utilities."""

from __future__ import annotations

import secrets
from uuid import UUID


def generate_secure_uuid() -> UUID:
    """Generate a UUIDv4 backed by ``secrets.token_bytes`` (CSPRNG)."""
    random_bytes = bytearray(secrets.token_bytes(16))
    # Set version to 4 (0100) and variant to RFC 4122 (10xx)
    random_bytes[6] = (random_bytes[6] & 0x0F) | 0x40
    random_bytes[8] = (random_bytes[8] & 0x3F) | 0x80
    return UUID(bytes=bytes(random_bytes))


def parse_session_id(session_id: UUID | str) -> UUID:
    """Validate and normalize a session identifier to a ``UUID`` instance.

    Raises:
        InvalidSessionIdError: If ``session_id`` is not a valid UUID.
    """
    from ephemeralrag.core.exceptions import InvalidSessionIdError

    if isinstance(session_id, UUID):
        return session_id
    if isinstance(session_id, str):
        stripped = session_id.strip()
        if not stripped:
            raise InvalidSessionIdError("Session ID cannot be empty.")
        try:
            return UUID(stripped)
        except ValueError as exc:
            raise InvalidSessionIdError(f"Malformed session ID: {session_id!r}") from exc
    raise InvalidSessionIdError(
        f"Session ID must be a UUID or str, got {type(session_id).__name__}."
    )
