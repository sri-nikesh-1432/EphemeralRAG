# Configuration

`Config` validates all settings at initialization and rejects any `storage` backend other than `"memory"` with `UnsupportedStorageError`.

Sections:
- `session`: `ttl` (1800.0), `auto_cleanup` (True), `cleanup_interval` (60.0), `max_sessions` (10000)
- `memory`: `mode` ("full_history"), `preserve_order` (True), `max_messages_per_session` (10000), `max_message_bytes` (1048576), `max_total_memory_bytes` (536870912), `context_budget_tokens` (None), `failed_turn_policy` ("discard" | "retain_user")
- `security`: `isolate_sessions` (True), `require_ownership` (False)
- `concurrency`: `per_session_lock` (True)
- `observability`: `enabled` (False), `logger_name` ("ephemeralrag"), `include_timings` (True)
