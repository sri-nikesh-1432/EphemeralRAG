const INTEGRATIONS = [
  {
    name: "Custom Python RAG (Core)",
    install: "pip install ephemeralrag",
    deps: "Zero mandatory third-party dependencies",
    notes: "First-class integration via CustomRAGAdapter or implementing RAGAdapter.",
    limits: "Runs inside your Python process.",
    code: `from ephemeralrag import CustomRAGAdapter, EphemeralRAG, RAGResponse

async def my_rag(query: str, history) -> RAGResponse:
    return RAGResponse(answer=f"Answered '{query}' with {len(history)} prior messages.")

adapter = CustomRAGAdapter(my_rag)`,
  },
  {
    name: "FastAPI",
    install: 'pip install "ephemeralrag[fastapi]"',
    deps: "fastapi>=0.110.0, uvicorn>=0.27.0",
    notes: "Manage EphemeralRAG in FastAPI lifespan and bind owner_id from auth headers.",
    limits: "Single-worker RAM scope; multi-worker deployments need sticky routing.",
    code: `@app.post("/sessions/{session_id}/ask")
async def ask(session_id: str, body: AskRequest, x_user_id: str = Header(...)):
    session = rag_memory.get_session(session_id, owner_id=x_user_id)
    return await session.ask(body.query, rag=rag_adapter)`,
  },
  {
    name: "Streamlit",
    install: 'pip install "ephemeralrag[streamlit]"',
    deps: "streamlit>=1.30.0",
    notes: "Cache EphemeralRAG with @st.cache_resource and store session_id in st.session_state.",
    limits: "Runs in-process with Streamlit server.",
    code: `@st.cache_resource
def get_memory():
    return EphemeralRAG()`,
  },
  {
    name: "LangChain (Optional)",
    install: 'pip install "ephemeralrag[langchain]"',
    deps: "langchain-core>=0.2.0",
    notes: "Wraps any LangChain Runnable implementing ainvoke/invoke.",
    limits: "Optional extra; not required for core EphemeralRAG.",
    code: `from ephemeralrag.adapters.langchain import LangChainAdapter
adapter = LangChainAdapter(my_chain)`,
  },
  {
    name: "LlamaIndex (Optional)",
    install: 'pip install "ephemeralrag[llamaindex]"',
    deps: "llama-index-core>=0.10.0",
    notes: "Wraps LlamaIndex ChatEngine or QueryEngine.",
    limits: "Optional extra; not required for core EphemeralRAG.",
    code: `from ephemeralrag.adapters.llamaindex import LlamaIndexAdapter
adapter = LlamaIndexAdapter(my_engine)`,
  },
  {
    name: "Haystack (Optional)",
    install: 'pip install "ephemeralrag[haystack]"',
    deps: "haystack-ai>=2.0.0",
    notes: "Wraps Haystack Pipeline or AsyncPipeline.",
    limits: "Optional extra; not required for core EphemeralRAG.",
    code: `from ephemeralrag.adapters.haystack import HaystackAdapter
adapter = HaystackAdapter(my_pipeline)`,
  },
];

export function IntegrationsView() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="border-b border-stone pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-garden">
          Integration Center
        </span>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-ink">
          You keep control of your RAG pipeline. EphemeralRAG manages the conversational memory.
        </h1>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {INTEGRATIONS.map((item) => (
          <div key={item.name} className="rounded-sm border border-stone bg-warmwhite p-6">
            <h2 className="font-serif text-2xl text-ink">{item.name}</h2>
            <div className="mt-2 font-mono text-xs text-cognac">{item.install}</div>
            <p className="mt-2 text-xs text-secondary">
              <strong>Dependencies:</strong> {item.deps}
            </p>
            <p className="mt-1 text-sm text-ink">{item.notes}</p>
            <pre className="mt-3 overflow-x-auto rounded-sm border border-stone bg-cream p-3 font-mono text-xs text-ink">
              <code>{item.code}</code>
            </pre>
            <p className="mt-2 text-[11px] text-muted">
              <strong>Limitation:</strong> {item.limits}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
