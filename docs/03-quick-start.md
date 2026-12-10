# Quick Start

```python
import asyncio
from ephemeralrag import CustomRAGAdapter, EphemeralRAG, RAGResponse

async def my_rag(query: str, history) -> RAGResponse:
    return RAGResponse(answer=f"Answer to '{query}' (history={len(history)})")

async def main() -> None:
    adapter = CustomRAGAdapter(my_rag)
    async with EphemeralRAG() as memory:
        session = memory.create_session()
        r1 = await session.ask("What is EphemeralRAG?", rag=adapter)
        r2 = await session.ask("How does it store messages?", rag=adapter)
        print(r1.answer)
        print(r2.answer)

asyncio.run(main())
```
