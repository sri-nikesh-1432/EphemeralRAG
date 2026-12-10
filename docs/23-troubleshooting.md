# Troubleshooting

- **`SessionNotFoundError` in production**: Ensure sticky sessions or single-worker deployment; RAM sessions are not shared across multiple processes.
- **`ContextBudgetExceededError`**: Full-history mode does not truncate. Either increase `memory.context_budget_tokens` or call `await session.clear()` to start fresh.
- **`InvalidAdapterError`**: Ensure your adapter implements `async def generate(self, query, history) -> RAGResponse`, or wrap callables with `CustomRAGAdapter`.
