"""Pydantic schemas for the EphemeralRAG demo backend."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class CreateSessionRequest(BaseModel):
    title: str = Field(default="New conversation", max_length=80)
    ttl_seconds: float | None = Field(default=None, gt=0, le=3600)


class AskRequest(BaseModel):
    query: str = Field(min_length=1, max_length=4000)


class KnowledgeUploadRequest(BaseModel):
    title: str = Field(default="Uploaded Document", max_length=120)
    content: str = Field(min_length=1, max_length=100_000)


class SessionSummary(BaseModel):
    session_id: str
    title: str
    status: str
    message_count: int
    created_at: str
    last_activity: str
    ttl_seconds: float
    expires_in_seconds: float


class AskResponse(BaseModel):
    session_id: str
    answer: str
    sources: list[Any] | None = None
    history_length: int
    context_passed_count: int
    metadata: SessionSummary


class InspectResponse(BaseModel):
    session_id: str
    storage: str
    status: str
    message_count: int
    created_at: str
    last_activity: str
    ttl_seconds: float
    expires_in_seconds: float
    history: list[dict[str, Any]]
