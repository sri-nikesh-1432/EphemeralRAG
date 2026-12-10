import { useState } from "react";
import { Copy, Check, Terminal, BookOpen, Play, ArrowUpRight } from "lucide-react";
import { ArchitectureDemo } from "./components/ArchitectureDemo";
import { Playground } from "./components/Playground";
import { DocsView } from "./components/DocsView";

type Tab = "home" | "playground" | "docs";

const INTEGRATIONS: Record<string, { badge: string; code: string }> = {
  "Custom RAG": {
    badge: "Core (Built-in)",
    code: `from ephemeralrag import CustomRAGAdapter, EphemeralRAG, RAGResponse

adapter = CustomRAGAdapter(
    lambda query, history: RAGResponse(
        answer=f"Answered '{query}' using {len(history)} prior messages.",
        sources=["local_index"],
    )
)

async with EphemeralRAG() as memory:
    session = memory.create_session()
    resp = await session.ask("What is EphemeralRAG?", rag=adapter)`,
  },
  LangChain: {
    badge: "Optional Extra: [langchain]",
    code: `from ephemeralrag import EphemeralRAG
from ephemeralrag.adapters.langchain import LangChainAdapter

adapter = LangChainAdapter(my_langchain_runnable)
async with EphemeralRAG() as memory:
    session = memory.create_session()
    resp = await session.ask("Summarize section 2", rag=adapter)`,
  },
  LlamaIndex: {
    badge: "Optional Extra: [llamaindex]",
    code: `from ephemeralrag import EphemeralRAG
from ephemeralrag.adapters.llamaindex import LlamaIndexAdapter

adapter = LlamaIndexAdapter(my_chat_engine)
async with EphemeralRAG() as memory:
    session = memory.create_session()
    resp = await session.ask("Compare with BM25", rag=adapter)`,
  },
  Haystack: {
    badge: "Optional Extra: [haystack]",
    code: `from ephemeralrag import EphemeralRAG
from ephemeralrag.adapters.haystack import HaystackAdapter

adapter = HaystackAdapter(my_haystack_pipeline)
async with EphemeralRAG() as memory:
    session = memory.create_session()
    resp = await session.ask("Explain the pipeline", rag=adapter)`,
  },
  FastAPI: {
    badge: "Example: examples/fastapi/",
    code: `@app.post("/sessions/{session_id}/ask")
async def ask(session_id: str, body: AskRequest, x_user_id: str = Header(...)):
    session = rag_memory.get_session(session_id, owner_id=x_user_id)
    response = await session.ask(body.query, rag=rag_adapter)
    return {"answer": response.answer, "sources": response.sources}`,
  },
  Streamlit: {
    badge: "Example: examples/streamlit/",
    code: `engine = get_memory_engine()
session = engine.get_session(st.session_state.session_id)
if prompt := st.chat_input("Ask a question..."):
    response = asyncio.run(session.ask(prompt, rag=adapter))`,
  },
};

const FAQ_ITEMS = [
  {
    q: "Does EphemeralRAG need a database?",
    a: "No. EphemeralRAG stores all conversation state exclusively in volatile Python RAM and rejects non-memory storage backends.",
  },
  {
    q: "Does it replace a vector database?",
    a: "No. Your existing vector database, embeddings, and document ingestion pipeline remain completely untouched.",
  },
  {
    q: "Does it provide an LLM?",
    a: "No. EphemeralRAG is model-agnostic and connects to your existing LLM through the universal RAGAdapter protocol.",
  },
  {
    q: "Does it support multiple users?",
    a: "Yes. Every session receives its own isolated ConversationHistory and CSPRNG UUIDv4, with optional owner_id verification.",
  },
  {
    q: "Can it integrate with LangChain?",
    a: "Yes, via the optional LangChainAdapter (pip install ephemeralrag[langchain]), as well as LlamaIndex and Haystack.",
  },
  {
    q: "Does conversation history survive a restart?",
    a: "No. By design, all active RAM sessions are lost when the Python application process restarts.",
  },
  {
    q: "What happens when a user closes a browser tab?",
    a: "Even if the browser never sends an explicit close request, monotonic-clock TTL expiration (1800s default) automatically cleans up inactive sessions.",
  },
  {
    q: "Is cloud hosting required?",
    a: "No. EphemeralRAG runs locally inside your Python process with no mandatory external services or API keys.",
  },
  {
    q: "Does it work with local models?",
    a: "Yes. Pair CustomRAGAdapter with Ollama, llama.cpp, vLLM, or any local retriever for end-to-end local execution.",
  },
  {
    q: "How does session isolation work?",
    a: "Each session allocates a separate ConversationHistory object in InMemoryMessageStore and serializes its own turns via PerSessionLockRegistry.",
  },
];

export function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [copied, setCopied] = useState(false);
  const [activeIntegration, setActiveIntegration] = useState("Custom RAG");
  const [activeStep, setActiveStep] = useState(0);

  const copyInstall = () => {
    navigator.clipboard?.writeText("pip install ephemeralrag");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const lifecycleSteps = [
    "1. Receive query",
    "2. Validate session & ownership",
    "3. Acquire per-session lock",
    "4. Retrieve full RAM history",
    "5. Assemble & check budget",
    "6. Invoke RAGAdapter",
    "7. Validate RAGResponse",
    "8. Append user + assistant",
    "9. Touch activity clock",
    "10. Release session lock",
    "11. Return RAGResponse",
  ];

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-stone bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <button
            onClick={() => setTab("home")}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="h-2.5 w-2.5 bg-sage inline-block" />
            <span className="font-semibold tracking-tight text-ink">EphemeralRAG</span>
            <span className="font-mono text-[11px] text-muted border border-stone px-1.5 py-0.5">
              v0.1.0
            </span>
          </button>

          <nav className="flex items-center gap-6 text-sm">
            <button
              onClick={() => setTab("home")}
              className={tab === "home" ? "font-semibold text-ink" : "text-muted hover:text-ink"}
            >
              Overview
            </button>
            <button
              onClick={() => setTab("playground")}
              className={`inline-flex items-center gap-1.5 ${
                tab === "playground" ? "font-semibold text-sage" : "text-muted hover:text-ink"
              }`}
            >
              <Play className="h-3.5 w-3.5" /> Playground
            </button>
            <button
              onClick={() => setTab("docs")}
              className={`inline-flex items-center gap-1.5 ${
                tab === "docs" ? "font-semibold text-ink" : "text-muted hover:text-ink"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" /> Docs
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {tab === "playground" && <Playground />}
        {tab === "docs" && <DocsView />}

        {tab === "home" && (
          <>
            {/* Hero */}
            <section className="border-b border-stone">
              <div className="mx-auto max-w-6xl px-6 py-16 md:py-24">
                <div className="max-w-3xl">
                  <div className="font-mono text-xs uppercase tracking-widest text-sage">
                    RAM-Only Conversational Memory Infrastructure
                  </div>
                  <h1 className="mt-4 text-4xl font-semibold tracking-tight text-ink md:text-5xl">
                    Conversational memory for RAG. Without persistent storage.
                  </h1>
                  <p className="mt-5 text-lg leading-relaxed text-muted">
                    Add isolated, context-aware conversational memory to your existing RAG
                    application. Keep conversation state in RAM. Automatically discard it when
                    the session ends.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => setTab("playground")}
                      className="bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:bg-ink/90"
                    >
                      Get Started
                    </button>
                    <button
                      onClick={() => setTab("docs")}
                      className="border border-stone bg-cream px-5 py-2.5 text-sm font-medium text-ink hover:border-ink/40"
                    >
                      Read Documentation
                    </button>
                    <a
                      href="https://github.com/sri-nikesh-1432/EphemeralRAG"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 border border-stone bg-paper px-5 py-2.5 text-sm font-medium text-muted hover:text-ink"
                    >
                      View GitHub <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  {/* Terminal Install Snippet */}
                  <div
                    id="install"
                    className="mt-8 inline-flex items-center gap-4 border border-stone bg-cream px-4 py-2.5 font-mono text-sm"
                  >
                    <Terminal className="h-4 w-4 text-sage" />
                    <span>pip install ephemeralrag</span>
                    <button
                      onClick={copyInstall}
                      className="ml-2 text-xs text-muted hover:text-ink inline-flex items-center gap-1"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-sage" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Interactive Architecture Demonstration */}
            <section className="border-b border-stone py-16">
              <div className="mx-auto max-w-6xl px-6">
                <ArchitectureDemo />
              </div>
            </section>

            {/* Why EphemeralRAG */}
            <section className="border-b border-stone bg-cream/40 py-16">
              <div className="mx-auto max-w-6xl px-6">
                <h2 className="text-2xl font-semibold tracking-tight">Why EphemeralRAG?</h2>
                <div className="mt-8 grid gap-6 md:grid-cols-3">
                  {[
                    {
                      title: "No Mandatory Database",
                      body: "Zero SQLite, Postgres, or Redis setup. Persistent backends are explicitly rejected at configuration time.",
                    },
                    {
                      title: "Independent Conversations",
                      body: "Every session owns a dedicated ConversationHistory keyed by a CSPRNG UUIDv4 identifier.",
                    },
                    {
                      title: "Full-History Context",
                      body: "Complete ordered turns stay in RAM without silent truncation, paired with explicit context-budget checks.",
                    },
                    {
                      title: "Framework-Independent Adapters",
                      body: "Connect custom Python functions, LangChain, LlamaIndex, or Haystack through one universal protocol.",
                    },
                    {
                      title: "Automatic Expiration",
                      body: "Monotonic-clock TTL cleanup reclaims inactive sessions even if a browser tab closes unexpectedly.",
                    },
                    {
                      title: "Local-First Architecture",
                      body: "Runs inside your Python process with zero mandatory cloud services, network calls, or API keys.",
                    },
                  ].map((card) => (
                    <div key={card.title} className="border border-stone bg-paper p-5">
                      <h3 className="font-semibold text-ink">{card.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted">{card.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* How It Works: 11-Step Lifecycle */}
            <section className="border-b border-stone py-16">
              <div className="mx-auto max-w-6xl px-6">
                <h2 className="text-2xl font-semibold tracking-tight">
                  How It Works: Request Lifecycle
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Every call to <code className="font-mono">session.ask()</code> follows a
                  deterministic 11-step lifecycle. Click any step to inspect.
                </p>
                <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {lifecycleSteps.map((step, idx) => (
                    <button
                      key={step}
                      onClick={() => setActiveStep(idx)}
                      className={`text-left border p-3 text-xs font-mono transition ${
                        activeStep === idx
                          ? "border-sage bg-sage/10 text-ink font-semibold"
                          : "border-stone bg-cream/50 text-muted hover:text-ink"
                      }`}
                    >
                      {step}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Integration Showcase */}
            <section className="border-b border-stone bg-cream/40 py-16">
              <div className="mx-auto max-w-6xl px-6">
                <h2 className="text-2xl font-semibold tracking-tight">Integration Showcase</h2>
                <div className="mt-6 flex flex-wrap gap-2">
                  {Object.keys(INTEGRATIONS).map((name) => (
                    <button
                      key={name}
                      onClick={() => setActiveIntegration(name)}
                      className={`px-3 py-1.5 text-xs font-medium border ${
                        activeIntegration === name
                          ? "border-ink bg-ink text-paper"
                          : "border-stone bg-paper text-muted hover:text-ink"
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div className="mt-4 border border-stone bg-paper p-5">
                  <div className="font-mono text-xs text-sage mb-3">
                    {INTEGRATIONS[activeIntegration].badge}
                  </div>
                  <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-ink">
                    <code>{INTEGRATIONS[activeIntegration].code}</code>
                  </pre>
                </div>
              </div>
            </section>

            {/* Feature Comparison */}
            <section className="border-b border-stone py-16">
              <div className="mx-auto max-w-6xl px-6">
                <h2 className="text-2xl font-semibold tracking-tight">Feature Comparison</h2>
                <div className="mt-6 overflow-x-auto border border-stone">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-cream border-b border-stone text-xs uppercase font-mono text-muted">
                      <tr>
                        <th className="p-3">Capability</th>
                        <th className="p-3">Manual Dict</th>
                        <th className="p-3">Persistent DB</th>
                        <th className="p-3 text-sage">EphemeralRAG</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone bg-paper text-xs">
                      <tr>
                        <td className="p-3 font-medium">Zero disk / DB footprint</td>
                        <td className="p-3">Yes</td>
                        <td className="p-3">No</td>
                        <td className="p-3 font-semibold text-sage">Yes (enforced)</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-medium">Per-session async locking</td>
                        <td className="p-3">Manual</td>
                        <td className="p-3">DB transactions</td>
                        <td className="p-3 font-semibold text-sage">Built-in</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-medium">Monotonic TTL expiration</td>
                        <td className="p-3">Manual</td>
                        <td className="p-3">Cron / Redis TTL</td>
                        <td className="p-3 font-semibold text-sage">Built-in</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-medium">Survives process restart</td>
                        <td className="p-3">No</td>
                        <td className="p-3">Yes</td>
                        <td className="p-3">No (by design)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* Use Cases */}
            <section className="border-b border-stone bg-cream/40 py-16">
              <div className="mx-auto max-w-6xl px-6">
                <h2 className="text-2xl font-semibold tracking-tight">Use Cases</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
                  {[
                    "PDF Question-Answering Systems",
                    "Internal Company Knowledge Assistants",
                    "Research Assistants",
                    "Educational RAG Systems",
                    "Local LLM Applications",
                    "Customer-Support RAG Applications",
                  ].map((uc) => (
                    <div key={uc} className="border border-stone bg-paper p-4 font-medium">
                      {uc}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* FAQ */}
            <section className="py-16">
              <div className="mx-auto max-w-6xl px-6">
                <h2 className="text-2xl font-semibold tracking-tight">
                  Frequently Asked Questions
                </h2>
                <div className="mt-8 grid gap-6 md:grid-cols-2">
                  {FAQ_ITEMS.map((item) => (
                    <div key={item.q} className="border-b border-stone pb-4">
                      <h3 className="font-semibold text-sm text-ink">{item.q}</h3>
                      <p className="mt-1.5 text-sm text-muted leading-relaxed">{item.a}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-stone bg-cream/60 py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-muted">
          <div>
            <span className="font-semibold text-ink">EphemeralRAG</span> — MIT License.
          </div>
          <div className="flex flex-wrap gap-5">
            <button onClick={() => setTab("docs")} className="hover:text-ink">
              Documentation
            </button>
            <button onClick={() => setTab("docs")} className="hover:text-ink">
              API Reference
            </button>
            <button onClick={() => setTab("playground")} className="hover:text-ink">
              Playground
            </button>
            <a
              href="https://github.com/sri-nikesh-1432/EphemeralRAG"
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink"
            >
              GitHub
            </a>
            <a
              href="https://github.com/sri-nikesh-1432/EphemeralRAG/blob/main/SECURITY.md"
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink"
            >
              Security Policy
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
