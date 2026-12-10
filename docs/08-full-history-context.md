# Full-History Context

EphemeralRAG distinguishes three concepts:
1. **RAM Retention**: Complete ordered history is kept in RAM until session termination.
2. **Adapter Input**: `ContextAssembler` passes all prior messages plus the current query.
3. **LLM Context Window**: An LLM's token window is finite. Configure `memory.context_budget_tokens` (or per-call `budget_tokens`) to raise `ContextBudgetExceededError` explicitly rather than silently dropping messages.
