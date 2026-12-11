import { useState } from "react";

interface ArchNode {
  id: string;
  name: string;
  owner: "EphemeralRAG" | "Developer's RAG App";
  beginner: string;
  responsibility: string;
  inputs: string;
  outputs: string;
  lifecycle: string;
  failure: string;
}

const NODES: ArchNode[] = [
  {
    id: "public-api",
    name: "1. Public API (EphemeralRAG / SessionHandle)",
    owner: "EphemeralRAG",
    beginner: "The main Python object you import to create sessions and call session.ask().",
    responsibility: "Exposes create_session, get_session, ask, get_history, clear, close, cleanup, close_all.",
    inputs: "Config, owner_id, query string, RAGAdapter.",
    outputs: "SessionHandle, RAGResponse, SessionMetadata.",
    lifecycle: "Created once per Python process; closed on shutdown via close_all().",
    failure: "Raises SessionNotFoundError, SessionClosedError, SessionExpiredError.",
  },
  {
    id: "session-manager",
    name: "2. Session Manager",
    owner: "EphemeralRAG",
    beginner: "Creates unique session IDs, checks if a session expired, and enforces per-session locks.",
    responsibility: "Coordinates registry, monotonic TTL checks, ownership validation, and PerSessionLockRegistry.",
    inputs: "session_id, owner_id, Clock.",
    outputs: "Validated ConversationState or terminal exception.",
    lifecycle: "Active until close_session() or monotonic TTL expiration.",
    failure: "MaxSessionsExceededError, SessionOwnershipError.",
  },
  {
    id: "session-registry",
    name: "3. Session Registry",
    owner: "EphemeralRAG",
    beginner: "A lookup table of active sessions plus a lightweight record of closed/expired IDs.",
    responsibility: "Maps UUID -> ConversationState and tracks terminal tombstones without message content.",
    inputs: "ConversationState, TerminalReason.",
    outputs: "Active state or terminal reason ('closed' | 'expired').",
    lifecycle: "In-process only; lost on restart.",
    failure: "Bounded tombstone eviction after 50,000 closed IDs.",
  },
  {
    id: "conv-state",
    name: "4. Conversation State",
    owner: "EphemeralRAG",
    beginner: "Holds timestamps, status, and owner_id for one individual chat.",
    responsibility: "Tracks created_at, last_activity, monotonic timestamps, status, and owner_id.",
    inputs: "Initial clock timestamps and Config.",
    outputs: "SessionMetadata (safe view without messages).",
    lifecycle: "Created with session, mutated on touch_session(), marked terminal on close/expire.",
    failure: "Status transitions prevent reuse after close/expire.",
  },
  {
    id: "ram-store",
    name: "5. RAM Memory Storage (InMemoryMessageStore)",
    owner: "EphemeralRAG",
    beginner: "Gives every session its own private Python list of messages in RAM.",
    responsibility: "Stores isolated ConversationHistory objects and enforces byte/count limits.",
    inputs: "session_id, immutable ConversationMessage.",
    outputs: "Immutable tuple snapshot of ordered messages.",
    lifecycle: "Allocated on create_session(); deleted on close or expiration.",
    failure: "MaxMessagesExceededError, MessageSizeExceededError, TotalMemoryLimitExceededError.",
  },
  {
    id: "context-assembler",
    name: "6. Context Assembler",
    owner: "EphemeralRAG",
    beginner: "Checks that messages are valid, preserves chronological order, and checks token budgets.",
    responsibility: "Validates query & history structure; enforces context_budget_tokens without silent truncation.",
    inputs: "session_id, query, full history, budget_tokens.",
    outputs: "AssembledContext with ContextMetadata.",
    lifecycle: "Stateless per-turn execution under session lock.",
    failure: "ContextBudgetExceededError, InvalidMessageError.",
  },
  {
    id: "rag-adapter",
    name: "7. RAG Adapter (RAGAdapter / CustomRAGAdapter)",
    owner: "EphemeralRAG",
    beginner: "The bridge between EphemeralRAG and your own RAG code (Custom, LangChain, LlamaIndex, Haystack).",
    responsibility: "Normalizes (query, history) -> RAGResponse and validates adapter return types.",
    inputs: "Current query string + complete prior history.",
    outputs: "Validated RAGResponse(answer, sources, metadata).",
    lifecycle: "Invoked per turn inside TurnLifecycleExecutor.",
    failure: "InvalidAdapterError, AdapterExecutionError, MalformedResponseError.",
  },
  {
    id: "dev-pipeline",
    name: "8. Developer's Retrieval & LLM Pipeline",
    owner: "Developer's RAG App",
    beginner: "Your existing vector database (FAISS, Chroma, Pinecone) and LLM (OpenAI, Gemini, Ollama).",
    responsibility: "Contextualizes query, retrieves chunks, builds prompt, and generates answer.",
    inputs: "query + history from RAGAdapter.",
    outputs: "Answer string and optional source citations.",
    lifecycle: "Owned and scaled independently by your application.",
    failure: "Upstream LLM/vector-DB errors are caught and never corrupt session history.",
  },
];

export function ArchitectureExplorer() {
  const [selectedId, setSelectedId] = useState(NODES[0].id);
  const [viewMode, setViewMode] = useState<"beginner" | "technical">("beginner");

  const active = NODES.find((n) => n.id === selectedId) ?? NODES[0];

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone pb-6">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-garden">
            System Design
          </span>
          <h1 className="mt-2 font-serif text-4xl tracking-tight text-ink">
            Architecture Explorer
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-secondary">
            Click any component below to inspect its responsibility, inputs, outputs,
            ownership, and failure conditions.
          </p>
        </div>
        <div className="flex border border-stone bg-cream p-0.5 text-xs">
          <button
            onClick={() => setViewMode("beginner")}
            className={`px-3 py-1.5 font-medium ${
              viewMode === "beginner" ? "bg-warmwhite text-ink shadow-sm" : "text-secondary"
            }`}
          >
            Beginner View
          </button>
          <button
            onClick={() => setViewMode("technical")}
            className={`px-3 py-1.5 font-medium ${
              viewMode === "technical" ? "bg-warmwhite text-ink shadow-sm" : "text-secondary"
            }`}
          >
            Technical View
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-2">
          {NODES.map((node) => (
            <button
              key={node.id}
              onClick={() => setSelectedId(node.id)}
              className={`w-full text-left rounded-sm border p-3.5 transition ${
                node.id === active.id
                  ? "border-ink bg-warmwhite shadow-sm"
                  : "border-stone bg-cream/40 hover:border-ink/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink">{node.name}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 border ${
                    node.owner === "EphemeralRAG"
                      ? "border-garden/40 text-garden"
                      : "border-cognac/40 text-cognac"
                  }`}
                >
                  {node.owner}
                </span>
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 rounded-sm border border-stone bg-warmwhite p-6">
          <div className="font-mono text-xs text-garden">{active.owner}</div>
          <h2 className="mt-1 font-serif text-2xl text-ink">{active.name}</h2>

          {viewMode === "beginner" ? (
            <div className="mt-5 space-y-4">
              <p className="text-base leading-relaxed text-ink">{active.beginner}</p>
              <div className="rounded-sm border border-stone bg-cream/50 p-4 text-xs text-secondary">
                <strong className="text-ink">What it receives:</strong> {active.inputs}
                <br />
                <strong className="text-ink">What it returns:</strong> {active.outputs}
              </div>
            </div>
          ) : (
            <dl className="mt-5 space-y-3 text-sm">
              {[
                ["Responsibility", active.responsibility],
                ["Inputs", active.inputs],
                ["Outputs", active.outputs],
                ["Data Ownership", active.owner],
                ["Lifecycle", active.lifecycle],
                ["Failure Conditions", active.failure],
              ].map(([label, val]) => (
                <div key={label} className="border-b border-stone pb-2.5">
                  <dt className="font-mono text-[11px] uppercase text-muted">{label}</dt>
                  <dd className="mt-1 text-ink">{val}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </div>
  );
}
