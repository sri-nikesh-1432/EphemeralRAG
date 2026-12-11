"""FastAPI application exposing the real EphemeralRAG engine for the playground."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from ephemeralrag import (
    InvalidSessionIdError,
    SessionClosedError,
    SessionExpiredError,
    SessionNotFoundError,
    SessionOwnershipError,
    __version__,
)

from demo.backend.schemas import (
    AskRequest,
    AskResponse,
    CreateSessionRequest,
    InspectResponse,
    KnowledgeUploadRequest,
    SessionSummary,
)
from demo.backend.services.memory_service import DemoMemoryService

service = DemoMemoryService(ttl_seconds=1800.0)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield
    await service.engine.close_all()


app = FastAPI(
    title="EphemeralRAG Interactive Demo Backend",
    version=__version__,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _require_namespace(x_client_namespace: str | None) -> str:
    ns = (x_client_namespace or "").strip()
    if not ns:
        return "default-demo-visitor"
    return ns[:64]


def _to_summary(meta, title: str) -> SessionSummary:
    return SessionSummary(
        session_id=str(meta.session_id),
        title=title,
        status=meta.status,
        message_count=meta.message_count,
        created_at=meta.created_at.isoformat(),
        last_activity=meta.last_activity.isoformat(),
        ttl_seconds=meta.ttl_seconds,
        expires_in_seconds=round(meta.expires_in_seconds, 1),
    )


@app.get("/api/health")
async def health() -> dict[str, object]:
    stats = service.engine.stats()
    return {
        "status": "ok",
        "ephemeralrag_version": __version__,
        **stats,
    }


@app.post("/api/sessions", response_model=SessionSummary)
async def create_session(
    body: CreateSessionRequest,
    x_client_namespace: str | None = Header(default=None),
) -> SessionSummary:
    owner_id = _require_namespace(x_client_namespace)
    session = service.engine.create_session(owner_id=owner_id)
    sid = str(session.session_id)
    service.session_titles[sid] = body.title
    service.session_owners[sid] = owner_id
    return _to_summary(session.metadata(), body.title)


@app.get("/api/sessions", response_model=list[SessionSummary])
async def list_sessions(
    x_client_namespace: str | None = Header(default=None),
) -> list[SessionSummary]:
    owner_id = _require_namespace(x_client_namespace)
    results: list[SessionSummary] = []
    for meta in service.engine.active_sessions():
        sid = str(meta.session_id)
        if service.session_owners.get(sid) == owner_id:
            results.append(_to_summary(meta, service.session_titles.get(sid, "Session")))
    return results


@app.post("/api/sessions/{session_id}/ask", response_model=AskResponse)
async def ask_question(
    session_id: str,
    body: AskRequest,
    x_client_namespace: str | None = Header(default=None),
) -> AskResponse:
    owner_id = _require_namespace(x_client_namespace)
    try:
        session = service.engine.get_session(session_id, owner_id=owner_id)
        prior_count = len(session.get_history())
        adapter = service.get_adapter(owner_id)
        response = await session.ask(body.query, rag=adapter)
        meta = session.metadata()
        title = service.session_titles.get(str(session.session_id), "Session")
        return AskResponse(
            session_id=str(session.session_id),
            answer=response.answer,
            sources=response.sources,
            history_length=meta.message_count,
            context_passed_count=prior_count,
            metadata=_to_summary(meta, title),
        )
    except (InvalidSessionIdError, SessionNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (SessionExpiredError, SessionClosedError) as exc:
        raise HTTPException(status_code=410, detail=str(exc)) from exc
    except SessionOwnershipError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@app.get("/api/sessions/{session_id}/inspect", response_model=InspectResponse)
async def inspect_session(
    session_id: str,
    x_client_namespace: str | None = Header(default=None),
) -> InspectResponse:
    owner_id = _require_namespace(x_client_namespace)
    try:
        session = service.engine.get_session(session_id, owner_id=owner_id)
        meta = session.metadata()
        history = [
            {
                "id": str(m.id),
                "role": m.role,
                "content": m.content,
                "timestamp": m.timestamp.isoformat(),
            }
            for m in session.get_history()
        ]
        return InspectResponse(
            session_id=str(meta.session_id),
            storage="memory (RAM-only)",
            status=meta.status,
            message_count=meta.message_count,
            created_at=meta.created_at.isoformat(),
            last_activity=meta.last_activity.isoformat(),
            ttl_seconds=meta.ttl_seconds,
            expires_in_seconds=round(meta.expires_in_seconds, 1),
            history=history,
        )
    except (InvalidSessionIdError, SessionNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (SessionExpiredError, SessionClosedError) as exc:
        raise HTTPException(status_code=410, detail=str(exc)) from exc
    except SessionOwnershipError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@app.post("/api/sessions/{session_id}/clear")
async def clear_session(
    session_id: str,
    x_client_namespace: str | None = Header(default=None),
) -> dict[str, int]:
    owner_id = _require_namespace(x_client_namespace)
    try:
        session = service.engine.get_session(session_id, owner_id=owner_id)
        removed = await session.clear()
        return {"messages_removed": removed}
    except SessionOwnershipError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.delete("/api/sessions/{session_id}")
async def close_session(
    session_id: str,
    x_client_namespace: str | None = Header(default=None),
) -> dict[str, object]:
    owner_id = _require_namespace(x_client_namespace)
    try:
        session = service.engine.get_session(session_id, owner_id=owner_id)
        removed = await session.close()
        service.session_titles.pop(session_id, None)
        service.session_owners.pop(session_id, None)
        return {"status": "closed", "messages_removed": removed}
    except SessionOwnershipError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/knowledge")
async def upload_knowledge(
    body: KnowledgeUploadRequest,
    x_client_namespace: str | None = Header(default=None),
) -> dict[str, object]:
    owner_id = _require_namespace(x_client_namespace)
    count = service.add_document(owner_id, body.title, body.content)
    return {"status": "indexed_in_ram", "chunks_added": count}
