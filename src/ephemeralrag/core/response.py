"""Standardized RAG response data model."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True, slots=True)
class RAGResponse:
    """Standardized response returned by any RAGAdapter implementation."""

    answer: str
    sources: list[Any] | None = None
    metadata: dict[str, Any] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if not isinstance(self.answer, str):
            raise TypeError(
                f"RAGResponse.answer must be a str, got {type(self.answer).__name__}."
            )
        if self.sources is not None and not isinstance(self.sources, list):
            raise TypeError(
                f"RAGResponse.sources must be a list or None, got {type(self.sources).__name__}."
            )
        if not isinstance(self.metadata, dict):
            raise TypeError(
                f"RAGResponse.metadata must be a dict, got {type(self.metadata).__name__}."
            )
