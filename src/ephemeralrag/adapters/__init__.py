"""Universal RAG adapter protocol and framework integrations."""

from ephemeralrag.adapters.base import RAGAdapter
from ephemeralrag.adapters.custom import CustomRAGAdapter
from ephemeralrag.adapters.haystack import HaystackAdapter
from ephemeralrag.adapters.langchain import LangChainAdapter
from ephemeralrag.adapters.llamaindex import LlamaIndexAdapter

__all__ = [
    "RAGAdapter",
    "CustomRAGAdapter",
    "LangChainAdapter",
    "LlamaIndexAdapter",
    "HaystackAdapter",
]
