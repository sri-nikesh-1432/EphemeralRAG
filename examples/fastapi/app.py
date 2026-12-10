"""Runnable example: FastAPI multi-user RAG endpoint with EphemeralRAG.

Run with:
    uvicorn examples.fastapi.app:app --reload
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

from ephemeralrag import (
    Config,
    CustomRAGAdapter,
    EphemeralRAG,
    RAGResponse,
    SessionClosedError,
    SessionExpiredError,
    SessionNotFoundError,
    SessionOwnershipError,
)

rag_memory = EphemeralRAG(
    Config(
        session={"ttl": 1800, "auto_cleanup": True, "cleanup_interval": 60},
        security={"isolate_sessions": True, "require_ownership": True},
    )
)

rag_adapter = CustomRAGAdapter(
    lambda query, history: RAGResponse(
        answer=f"Answered '{query}' with {len(history)} prior messages in RAM.",
        sources=["in-process-retriever"],
    )
)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield
    await rag_memory.close_all()


app = FastAPI(title="EphemeralRAG FastAPI Example", lifespan=lifespan)


class AskRequest(BaseModel):
    query: str


@app.post("/sessions")
async def create_session(x_user_id: str = Header(...)) -> dict[str, str]:
    session = rag_memory.create_session(owner_id=x_user_id)
    return {"session_id": str(session.session_id)}


@app.post("/sessions/{session_id}/ask")
async def ask_question(
    session_id: str,
    body: AskRequest,
    x_user_id: str = Header(...),
) -> dict[str, object]:
    try:
        session = rag_memory.get_session(session_id, owner_id=x_user_id)
        response = await session.ask(body.query, rag=rag_adapter)
        return {
            "answer": response.answer,
            "sources": response.sources,
            "message_count": len(session.get_history()),
        }
    except (SessionNotFoundError, SessionExpiredError, SessionClosedError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except SessionOwnershipError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


@app.delete("/sessions/{session_id}")
async def close_session(session_id: str, x_user_id: str = Header(...)) -> dict[str, int]:
    try:
        session = rag_memory.get_session(session_id, owner_id=x_user_id)
        removed = await session.close()
        return {"messages_removed": removed}
    except SessionOwnershipError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
