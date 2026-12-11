"""End-to-end tests for the FastAPI demo backend powered by EphemeralRAG."""

from __future__ import annotations

import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")

from fastapi.testclient import TestClient

from demo.backend.main import app


def test_demo_backend_session_lifecycle_and_isolation() -> None:
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        ns_a = {"X-Client-Namespace": "visitor-alice"}
        ns_b = {"X-Client-Namespace": "visitor-bob"}

        # Create Session A for Alice
        s_a = client.post("/api/sessions", json={"title": "Alice Chat"}, headers=ns_a)
        assert s_a.status_code == 200
        sid_a = s_a.json()["session_id"]

        # Create Session B for Bob
        s_b = client.post("/api/sessions", json={"title": "Bob Chat"}, headers=ns_b)
        assert s_b.status_code == 200
        sid_b = s_b.json()["session_id"]

        # Ask in Session A
        r1 = client.post(
            f"/api/sessions/{sid_a}/ask",
            json={"query": "What is RAG?"},
            headers=ns_a,
        )
        assert r1.status_code == 200
        assert r1.json()["context_passed_count"] == 0
        assert r1.json()["history_length"] == 2

        # Follow-up in Session A receives prior 2 messages
        r2 = client.post(
            f"/api/sessions/{sid_a}/ask",
            json={"query": "What are its main components?"},
            headers=ns_a,
        )
        assert r2.status_code == 200
        assert r2.json()["context_passed_count"] == 2
        assert r2.json()["history_length"] == 4

        # Bob cannot inspect or access Alice's session
        forbidden = client.get(f"/api/sessions/{sid_a}/inspect", headers=ns_b)
        assert forbidden.status_code == 403

        # Inspect Alice's RAM memory
        insp = client.get(f"/api/sessions/{sid_a}/inspect", headers=ns_a)
        assert insp.status_code == 200
        assert insp.json()["message_count"] == 4
        assert len(insp.json()["history"]) == 4

        # Close Alice's session -> Bob's remains active
        closed = client.delete(f"/api/sessions/{sid_a}", headers=ns_a)
        assert closed.status_code == 200
        assert closed.json()["status"] == "closed"

        gone = client.get(f"/api/sessions/{sid_a}/inspect", headers=ns_a)
        assert gone.status_code == 410

        bob_list = client.get("/api/sessions", headers=ns_b)
        assert bob_list.status_code == 200
        assert any(item["session_id"] == sid_b for item in bob_list.json())
