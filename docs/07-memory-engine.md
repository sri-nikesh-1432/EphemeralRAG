# Memory Engine

`InMemoryMessageStore` stores each session's messages in an independent `ConversationHistory` object.

## Limits Enforced
- `max_messages_per_session` (default `10,000`) -> `MaxMessagesExceededError`
- `max_message_bytes` (default `1 MiB`) -> `MessageSizeExceededError`
- `max_total_memory_bytes` (default `512 MiB`) -> `TotalMemoryLimitExceededError`

Snapshots are returned as immutable `tuple[ConversationMessage, ...]`.
