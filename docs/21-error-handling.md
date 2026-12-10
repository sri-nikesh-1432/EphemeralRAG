# Error Handling

All exceptions inherit from `EphemeralRAGError`:
- Configuration: `ConfigurationError`, `UnsupportedStorageError`
- Session: `InvalidSessionIdError`, `SessionNotFoundError`, `SessionExpiredError`, `SessionClosedError`, `SessionOwnershipError`, `MaxSessionsExceededError`
- Memory: `MaxMessagesExceededError`, `MessageSizeExceededError`, `TotalMemoryLimitExceededError`
- Context: `InvalidMessageError`, `ContextBudgetExceededError`
- Adapter: `InvalidAdapterError`, `AdapterExecutionError`, `MalformedResponseError`
