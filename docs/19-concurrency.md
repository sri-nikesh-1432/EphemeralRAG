# Concurrency

`PerSessionLockRegistry` assigns an independent `asyncio.Lock` per session UUID:
- Distinct sessions execute concurrently without blocking each other.
- Concurrent `ask()` calls on the same session execute in deterministic serial order.
- `close_session()` and `cleanup()` acquire the per-session lock before releasing memory.
- EphemeralRAG is single-process; multi-worker deployments do not share RAM registries.
