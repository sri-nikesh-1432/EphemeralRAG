# FAQ

- **Does EphemeralRAG need a database?** No. All state is kept in process RAM.
- **Does it replace a vector database?** No. Your existing vector DB stays untouched.
- **Does it provide an LLM?** No. You connect your own LLM via `RAGAdapter`.
- **Does it support multiple users?** Yes, with strict per-session isolation and optional `owner_id` validation.
- **Does conversation history survive a restart?** No. All RAM sessions are lost on process restart.
- **What happens when a user closes a browser tab?** Inactivity TTL (`1800s` default) automatically expires and cleans up the session.
- **Is cloud hosting required?** No. EphemeralRAG is local-first.
