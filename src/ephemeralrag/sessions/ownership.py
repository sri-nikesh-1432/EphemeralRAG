"""Session ownership validation helpers."""

from __future__ import annotations

from ephemeralrag.core.exceptions import SessionOwnershipError
from ephemeralrag.core.session import ConversationState


def validate_session_ownership(
    state: ConversationState,
    owner_id: str | None,
    *,
    require_ownership: bool = False,
) -> None:
    """Validate that ``owner_id`` matches the session's bound owner.

    Session IDs are not authentication credentials; host applications should
    bind and verify ``owner_id`` when serving multi-user traffic.
    """
    if state.owner_id is not None:
        if owner_id != state.owner_id:
            raise SessionOwnershipError(
                f"Caller is not authorized to access session {state.session_id}.",
                session_id=state.session_id,
            )
    elif require_ownership and not owner_id:
        raise SessionOwnershipError(
            f"Session {state.session_id} requires an owner_id.",
            session_id=state.session_id,
        )
