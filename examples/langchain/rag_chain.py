"""Example: Integrating a LangChain Runnable with EphemeralRAG."""

from __future__ import annotations

import asyncio
from typing import Any

from ephemeralrag import EphemeralRAG
from ephemeralrag.adapters.langchain import LangChainAdapter


class DemoLangChainRunnable:
    """Stand-in for a LangChain LCEL chain (implements ``ainvoke``)."""

    async def ainvoke(self, payload: dict[str, Any]) -> dict[str, Any]:
        query = payload["input"]
        history = payload["chat_history"]
        return {
            "answer": f"LangChain chain answered '{query}' using {len(history)} prior messages.",
            "context": ["langchain_doc_1.txt"],
        }


async def main() -> None:
    # Set use_lc_messages=True (default) when langchain-core is installed
    adapter = LangChainAdapter(DemoLangChainRunnable(), use_lc_messages=False)

    async with EphemeralRAG() as memory:
        session = memory.create_session()
        r1 = await session.ask("Summarize the architecture", rag=adapter)
        r2 = await session.ask("What about its adapters?", rag=adapter)
        print("Turn 1:", r1.answer)
        print("Turn 2:", r2.answer)


if __name__ == "__main__":
    asyncio.run(main())
