# Adapter Development

Implement the `RAGAdapter` protocol:

```python
from typing import Sequence
from ephemeralrag import ConversationMessage, RAGResponse

class MyAdapter:
    async def generate(
        self,
        query: str,
        history: Sequence[ConversationMessage],
    ) -> RAGResponse:
        # 1. Contextualize query using history if needed
        # 2. Retrieve documents from your vector DB
        # 3. Call your LLM and return RAGResponse
        return RAGResponse(answer="...", sources=["doc1"])
```
