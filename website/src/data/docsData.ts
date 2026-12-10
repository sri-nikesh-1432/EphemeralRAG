export interface DocPage {
  id: string;
  number: number;
  title: string;
  category: string;
  summary: string;
  sections: { heading: string; body: string; code?: string }[];
}

export const DOC_PAGES: DocPage[] = [
  {
    id: "introduction",
    number: 1,
    title: "Introduction",
    category: "Getting Started",
    summary: "RAM-only, session-isolated conversational memory infrastructure for RAG.",
    sections: [
      {
        heading: "Core Philosophy",
        body: "Remember everything during the conversation. Share nothing between conversations. Persist nothing after the session ends.",
      },
      {
        heading: "Scope",
        body: "EphemeralRAG is an independent memory layer. It does not replace your vector database, embeddings, retriever, or LLM provider.",
      },
    ],
  },
  {
    id: "installation",
    number: 2,
    title: "Installation",
    category: "Getting Started",
    summary: "Install EphemeralRAG with zero mandatory runtime dependencies.",
    sections: [
      {
        heading: "PyPI & Editable Install",
        body: "Requires Python >= 3.10. Optional extras are available for LangChain, LlamaIndex, Haystack, FastAPI, and Streamlit.",
        code: `pip install ephemeralrag\n\n# Optional framework extras\npip install "ephemeralrag[langchain]"\npip install "ephemeralrag[llamaindex]"\npip install "ephemeralrag[haystack]"`,
      },
    ],
  },
  {
    id: "quick-start",
    number: 3,
    title: "Quick Start",
    category: "Getting Started",
    summary: "Add isolated multi-turn memory to a RAG pipeline in under 20 lines.",
    sections: [
      {
        heading: "Async Session Lifecycle",
        body: "Create a session, ask follow-up questions through your adapter, and close the session when finished.",
        code: `from ephemeralrag import CustomRAGAdapter, EphemeralRAG, RAGResponse\n\nadapter = CustomRAGAdapter(lambda q, h: RAGResponse(answer=f"{q} (prior={len(h)})"))\n\nasync with EphemeralRAG() as memory:\n    session = memory.create_session()\n    r1 = await session.ask("What is Artificial Intelligence?", rag=adapter)\n    r2 = await session.ask("Give me its applications", rag=adapter)\n    await session.close()`,
      },
    ],
  },
  {
    id: "core-concepts",
    number: 4,
    title: "Core Concepts",
    category: "Fundamentals",
    summary: "Sessions, immutable messages, full history, and universal adapters.",
    sections: [
      {
        heading: "Data Models",
        body: "ConversationMessage stores id (UUID), role (user | assistant | system), content, timezone-aware timestamp, and optional metadata. RAGResponse returns answer, sources, and metadata.",
      },
    ],
  },
  {
    id: "architecture",
    number: 5,
    title: "Architecture",
    category: "Fundamentals",
    summary: "Layered design from public API down to your existing RAG pipeline.",
    sections: [
      {
        heading: "Internal Layers",
        body: "Public API -> Session Management Engine (Registry, Isolation, TTL Cleanup, Per-Session Locks) -> Volatile Memory Engine (InMemoryMessageStore, ConversationHistory) -> Context Assembler -> RAGAdapter.",
      },
    ],
  },
  {
    id: "session-management",
    number: 6,
    title: "Session Management",
    category: "Engine",
    summary: "CSPRNG UUIDv4 identifiers, explicit closure, and status validation.",
    sections: [
      {
        heading: "Lifecycle Operations",
        body: "Closed and expired sessions are never silently recreated. Calling get_session() on a terminated ID raises SessionClosedError or SessionExpiredError.",
        code: `session = memory.create_session(owner_id="user-42")\nmeta = session.metadata()\nawait session.clear()\nawait session.close()`,
      },
    ],
  },
  {
    id: "memory-engine",
    number: 7,
    title: "Memory Engine",
    category: "Engine",
    summary: "RAM-only per-session storage with configurable byte and count limits.",
    sections: [
      {
        heading: "Limit Enforcement",
        body: "InMemoryMessageStore enforces max_messages_per_session, max_message_bytes, and max_total_memory_bytes, raising explicit MemoryLimitError subclasses rather than dropping messages.",
      },
    ],
  },
  {
    id: "full-history-context",
    number: 8,
    title: "Full-History Context",
    category: "Engine",
    summary: "Distinguishing RAM retention from LLM context-window budgets.",
    sections: [
      {
        heading: "Explicit Context Budget",
        body: "All messages stay in RAM for the session lifetime. When memory.context_budget_tokens is configured and exceeded, ContextAssembler raises ContextBudgetExceededError instead of silently truncating.",
      },
    ],
  },
  {
    id: "adapter-development",
    number: 9,
    title: "Adapter Development",
    category: "Integrations",
    summary: "Implement the RAGAdapter protocol for any retriever or LLM.",
    sections: [
      {
        heading: "Protocol Signature",
        body: "Any class with async def generate(self, query: str, history: Sequence[ConversationMessage]) -> RAGResponse satisfies RAGAdapter.",
        code: `class MyAdapter:\n    async def generate(self, query, history):\n        return RAGResponse(answer="...", sources=["doc.pdf"])`,
      },
    ],
  },
  {
    id: "custom-rag-integration",
    number: 10,
    title: "Custom RAG Integration",
    category: "Integrations",
    summary: "Wrap any sync or async Python function with CustomRAGAdapter.",
    sections: [
      {
        heading: "First-Class Custom Pipelines",
        body: "CustomRAGAdapter accepts both coroutine functions and synchronous functions (executed safely via asyncio.to_thread). See examples/custom_rag/basic_rag.py.",
      },
    ],
  },
  {
    id: "langchain-integration",
    number: 11,
    title: "LangChain Integration",
    category: "Integrations",
    summary: "Optional LangChainAdapter for Runnable chains.",
    sections: [
      {
        heading: "Usage",
        body: "Install ephemeralrag[langchain] and pass any chain implementing ainvoke/invoke to LangChainAdapter(chain). See examples/langchain/rag_chain.py.",
      },
    ],
  },
  {
    id: "llamaindex-integration",
    number: 12,
    title: "LlamaIndex Integration",
    category: "Integrations",
    summary: "Optional LlamaIndexAdapter for ChatEngine and QueryEngine.",
    sections: [
      {
        heading: "Usage",
        body: "Install ephemeralrag[llamaindex] and pass your engine to LlamaIndexAdapter(engine). See examples/llamaindex/query_engine.py.",
      },
    ],
  },
  {
    id: "haystack-integration",
    number: 13,
    title: "Haystack Integration",
    category: "Integrations",
    summary: "Optional HaystackAdapter for Pipeline and AsyncPipeline.",
    sections: [
      {
        heading: "Usage",
        body: "Install ephemeralrag[haystack] and wrap your pipeline with HaystackAdapter(pipeline). See examples/haystack/pipeline.py.",
      },
    ],
  },
  {
    id: "fastapi-integration",
    number: 14,
    title: "FastAPI Integration",
    category: "Integrations",
    summary: "Serve multi-user RAG APIs with lifespan cleanup and owner_id.",
    sections: [
      {
        heading: "Pattern",
        body: "Manage a process-local EphemeralRAG instance with FastAPI lifespan and enforce owner_id from your auth middleware. See examples/fastapi/app.py.",
      },
    ],
  },
  {
    id: "streamlit-integration",
    number: 15,
    title: "Streamlit Integration",
    category: "Integrations",
    summary: "Build interactive Streamlit RAG apps backed by EphemeralRAG.",
    sections: [
      {
        heading: "Pattern",
        body: "Cache EphemeralRAG with @st.cache_resource and store session_id in st.session_state. See examples/streamlit/app.py.",
      },
    ],
  },
  {
    id: "cli-reference",
    number: 16,
    title: "CLI Reference",
    category: "Operations",
    summary: "Diagnostics, configuration inspection, benchmarks, and tests.",
    sections: [
      {
        heading: "Commands",
        body: "Run ephemeralrag --help to inspect all commands: doctor, info, config show, benchmark, test, examples, inspect.",
        code: `ephemeralrag doctor\nephemeralrag info\nephemeralrag config show\nephemeralrag benchmark --sessions 200 --turns 10`,
      },
    ],
  },
  {
    id: "configuration",
    number: 17,
    title: "Configuration",
    category: "Operations",
    summary: "Typed Config schema with strict RAM-only validation.",
    sections: [
      {
        heading: "Schema",
        body: "Config accepts session, memory, security, concurrency, and observability sections. Setting storage to anything other than 'memory' raises UnsupportedStorageError.",
      },
    ],
  },
  {
    id: "security-and-privacy",
    number: 18,
    title: "Security and Privacy",
    category: "Operations",
    summary: "Honest RAM-only guarantees, ownership validation, and limitations.",
    sections: [
      {
        heading: "Key Boundaries",
        body: "RAM-only storage prevents disk persistence in EphemeralRAG, but does not guarantee OS physical RAM zeroing or control external cloud LLM retention policies.",
      },
    ],
  },
  {
    id: "concurrency",
    number: 19,
    title: "Concurrency",
    category: "Operations",
    summary: "Per-session async locking and single-process scope.",
    sections: [
      {
        heading: "Deterministic Ordering",
        body: "Distinct sessions run concurrently; same-session turns acquire PerSessionLockRegistry locks so history order is never corrupted.",
      },
    ],
  },
  {
    id: "performance",
    number: 20,
    title: "Performance",
    category: "Operations",
    summary: "Reproducible local benchmarks against a raw dict baseline.",
    sections: [
      {
        heading: "Running Benchmarks",
        body: "Execute python benchmarks/run_benchmarks.py --sessions 100 --turns 5 25 to measure latency and tracemalloc memory delta in your environment.",
      },
    ],
  },
  {
    id: "error-handling",
    number: 21,
    title: "Error Handling",
    category: "Reference",
    summary: "Structured EphemeralRAGError exception hierarchy.",
    sections: [
      {
        heading: "Exception Families",
        body: "Includes ConfigurationError, SessionError (NotFound, Expired, Closed, Ownership, MaxSessions), MemoryLimitError, ContextError, and AdapterError.",
      },
    ],
  },
  {
    id: "api-reference",
    number: 22,
    title: "API Reference",
    category: "Reference",
    summary: "Complete public surface of EphemeralRAG and SessionHandle.",
    sections: [
      {
        heading: "Methods",
        body: "EphemeralRAG: create_session, get_session, active_sessions, cleanup, close_all, stats. SessionHandle: ask, get_history, metadata, clear, close.",
      },
    ],
  },
  {
    id: "troubleshooting",
    number: 23,
    title: "Troubleshooting",
    category: "Reference",
    summary: "Common issues in multi-worker deployments and context budgets.",
    sections: [
      {
        heading: "Multi-Worker Routing",
        body: "Because sessions live in process-local RAM, multi-worker deployments require sticky routing or a single-worker process.",
      },
    ],
  },
  {
    id: "faq",
    number: 24,
    title: "FAQ",
    category: "Reference",
    summary: "Answers to common architectural and privacy questions.",
    sections: [
      {
        heading: "Quick Answers",
        body: "No database required. Vector DB stays untouched. Sessions expire automatically via monotonic TTL (1800s default) and vanish on restart.",
      },
    ],
  },
  {
    id: "contributing",
    number: 25,
    title: "Contributing",
    category: "Reference",
    summary: "Development setup, test suite, and architectural rules.",
    sections: [
      {
        heading: "Standards",
        body: "Run pytest before submitting changes and preserve RAM-only, full-history, and strict session isolation invariants.",
      },
    ],
  },
];
