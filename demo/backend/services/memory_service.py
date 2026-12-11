"""Service layer wrapping the real EphemeralRAG engine for the demo backend."""

from __future__ import annotations

from ephemeralrag import Config, EphemeralRAG
from ephemeralrag.adapters.custom import CustomRAGAdapter

from demo.backend.adapters.sample_rag import build_demo_adapter


class DemoMemoryService:
    """Holds the process-local EphemeralRAG engine and per-namespace custom docs."""

    def __init__(self, ttl_seconds: float = 1800.0) -> None:
        self.engine = EphemeralRAG(
            Config(
                storage="memory",
                session={
                    "ttl": ttl_seconds,
                    "auto_cleanup": True,
                    "cleanup_interval": 15.0,
                    "max_sessions": 500,
                },
                security={
                    "isolate_sessions": True,
                    "require_ownership": True,
                },
            )
        )
        # Lightweight UI labels & optional user-uploaded docs keyed by namespace
        self.session_titles: dict[str, str] = {}
        self.session_owners: dict[str, str] = {}
        self.namespace_docs: dict[str, list[dict[str, str]]] = {}

    def get_adapter(self, owner_id: str) -> CustomRAGAdapter:
        return build_demo_adapter(self.namespace_docs.get(owner_id))

    def add_document(self, owner_id: str, title: str, content: str) -> int:
        docs = self.namespace_docs.setdefault(owner_id, [])
        chunks = [c.strip() for c in content.split("\n\n") if c.strip()] or [content.strip()]
        for idx, chunk in enumerate(chunks):
            docs.append(
                {
                    "id": f"upload-{len(docs) + idx}",
                    "title": f"{title} (Part {idx + 1})",
                    "content": chunk,
                }
            )
        return len(chunks)
