"""Example: Integrating a Haystack Pipeline with EphemeralRAG."""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from typing import Any

from ephemeralrag import EphemeralRAG
from ephemeralrag.adapters.haystack import HaystackAdapter


class DemoHaystackPipeline:
    """Stand-in for a Haystack AsyncPipeline (implements ``run_async``)."""

    async def run_async(self, inputs: dict[str, Any]) -> dict[str, Any]:
        pb = inputs["prompt_builder"]
        return {
            "llm": {
                "replies": [
                    SimpleNamespace(
                        text=f"Haystack replied to '{pb['query']}' (history={len(pb['history'])})"
                    )
                ]
            },
            "retriever": {"documents": ["haystack_doc_1"]},
        }


async def main() -> None:
    adapter = HaystackAdapter(DemoHaystackPipeline())

    async with EphemeralRAG() as memory:
        session = memory.create_session()
        r1 = await session.ask("What is Haystack?", rag=adapter)
        r2 = await session.ask("How does it connect to EphemeralRAG?", rag=adapter)
        print("Turn 1:", r1.answer)
        print("Turn 2:", r2.answer)


if __name__ == "__main__":
    asyncio.run(main())
