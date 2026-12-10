"""Privacy guarantees, logging redaction, and CLI integration tests."""

from __future__ import annotations

import logging
from pathlib import Path

from ephemeralrag import Config, CustomRAGAdapter, EphemeralRAG, RAGResponse
from ephemeralrag.cli.main import main as cli_main


async def test_no_files_created_during_ordinary_operation(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.chdir(tmp_path)
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer="Private answer"))

    async with EphemeralRAG() as mem:
        s = mem.create_session()
        await s.ask("Private user question", rag=adapter)
        await s.close()

    assert list(tmp_path.iterdir()) == []


async def test_observability_logs_never_expose_message_content(caplog) -> None:
    secret_query = "SUPER_SECRET_SSN_123_45_6789"
    secret_answer = "CONFIDENTIAL_DIAGNOSIS_XYZ"
    adapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer=secret_answer))

    cfg = Config(observability={"enabled": True, "logger_name": "ephemeralrag.test"})
    with caplog.at_level(logging.INFO, logger="ephemeralrag.test"):
        async with EphemeralRAG(config=cfg) as mem:
            s = mem.create_session()
            await s.ask(secret_query, rag=adapter)
            await s.close()

    assert len(caplog.records) >= 3
    full_log_text = "\n".join(r.getMessage() for r in caplog.records)
    assert secret_query not in full_log_text
    assert secret_answer not in full_log_text


def test_cli_commands_execute_cleanly(capsys) -> None:
    assert cli_main(["info", "--json"]) == 0
    assert cli_main(["config", "show", "--json"]) == 0
    assert cli_main(["inspect", "--json"]) == 0
    assert cli_main(["doctor", "--json"]) == 0
    assert cli_main(["examples"]) == 0
    out = capsys.readouterr().out
    assert "EphemeralRAG" in out
