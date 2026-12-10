# Session Management

`SessionManager` coordinates the full session lifecycle:

- `create_session(owner_id=None)` — Generates a CSPRNG UUIDv4, allocates isolated memory, and starts background TTL cleanup if enabled.
- `get_session(session_id, owner_id=None)` — Validates UUID format, active status, TTL expiration, and ownership. Raises `InvalidSessionIdError`, `SessionNotFoundError`, `SessionExpiredError`, `SessionClosedError`, or `SessionOwnershipError`.
- `close_session(session_id)` — Explicitly closes the session and releases its memory.
- `clear_session(session_id)` — Clears messages while keeping the session active.
- `active_sessions()` — Returns safe `SessionMetadata` without exposing messages.
- `cleanup()` / `close_all()` — Expires stale sessions or tears down all sessions on shutdown.
