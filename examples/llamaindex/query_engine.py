"""Example: Integrating a LlamaIndex ChatEngine/QueryEngine with EphemeralRAG."""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from typing import Any

from ephemeralrag import EphemeralRAG
from ephemeralrag.adapters.llamaindex import LlamaIndexAdapter


class DemoLlamaIndexEngine:
    """Stand-in for a LlamaIndex ChatEngine (implements ``achat``)."""

    async def achat(self, query: str, chat_history: list[Any]) -> SimpleNamespace:
        return SimpleNamespace(
            response=f"LlamaIndex answered '{query}' with {len(chat_history)} prior turns.",
            source_nodes=["node_alpha"],
        )


async def main() -> None:
    # Set use_chat_messages=True (default) when llama-index-core is installed
    adapter = LlamaIndexAdapter(DemoLlamaIndexEngine(), use_chat_messages=False)

    async with EphemeralRAG() as memory:
        session = memory.create_session()
        r1 = await session.ask("Explain vector indexing", rag=adapter)
        r2 = await session.ask("Compare it to BM25", rag=adapter)
        print("Turn 1:", r1.answer)
        print("Turn 2:", r2.answer)


if __name__ == "__main__":
    asyncio.run(main())
