import { useMemo, useState } from "react";
import {
  Plus,
  Send,
  Trash2,
  Clock,
  Eraser,
  Info,
  Upload,
  Layers,
  Cpu,
  KeyRound,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import {
  ChatTurnMessage,
  LLMProvider,
  chunkText,
  embedChunks,
  generateRAGResponse,
  retrieveTopK,
} from "../utils/ragEngine";

interface PlaySession {
  id: string;
  label: string;
  createdAt: string;
  lastActivity: string;
  status: "active" | "closed" | "expired";
  ttlSeconds: number;
  messages: ChatTurnMessage[];
}

const SAMPLE_DOC = `EphemeralRAG Architecture Overview
EphemeralRAG is a RAM-only, session-isolated conversational memory engine for RAG applications.
Unlike database-backed memory systems, EphemeralRAG keeps every session's conversation history strictly in volatile memory without writing to SQLite, PostgreSQL, Redis, or JSON files.

Session Isolation and Security
Each conversation receives its own ConversationHistory container keyed by a cryptographically random UUIDv4 identifier. User A can never access User B's memory space, and per-session async locks guarantee deterministic turn ordering.

Lifecycle and TTL Cleanup
Sessions expire automatically after 1800 seconds of inactivity using a monotonic clock, or immediately when session.close() is called. All active RAM sessions are lost when the application process restarts.`;

function makeUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function Playground() {
  // Stage 1: Knowledge Base & Pipeline State
  const [docName, setDocName] = useState("sample-ephemeralrag-notes.txt");
  const [rawText, setRawText] = useState(SAMPLE_DOC);
  const [chunkSize, setChunkSize] = useState(240);
  const [chunkOverlap, setChunkOverlap] = useState(40);
  const [provider, setProvider] = useState<LLMProvider>("local");
  const [apiKey, setApiKey] = useState("");
  const [kbReady, setKbReady] = useState(false);
  const [inspectTab, setInspectTab] = useState<"chunks" | "vectors">("chunks");

  // Stage 2: EphemeralRAG Session Registry (RAM-only React state)
  const [sessions, setSessions] = useState<PlaySession[]>(() => {
    const now = new Date().toISOString();
    return [
      {
        id: makeUuid(),
        label: "Session 1",
        createdAt: now,
        lastActivity: now,
        status: "active",
        ttlSeconds: 1800,
        messages: [],
      },
    ];
  });
  const [activeId, setActiveId] = useState<string>(sessions[0].id);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastQueryVec, setLastQueryVec] = useState<number[] | null>(null);

  const chunks = useMemo(
    () => chunkText(rawText, chunkSize, chunkOverlap),
    [rawText, chunkSize, chunkOverlap]
  );
  const embeddedChunks = useMemo(() => embedChunks(chunks, 32), [chunks]);

  const activeSession = sessions.find((s) => s.id === activeId) ?? sessions[0];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setDocName(file.name);
    setRawText(text);
    setKbReady(false);
  };

  const createSession = () => {
    const now = new Date().toISOString();
    const newSession: PlaySession = {
      id: makeUuid(),
      label: `Session ${sessions.length + 1}`,
      createdAt: now,
      lastActivity: now,
      status: "active",
      ttlSeconds: 1800,
      messages: [],
    };
    setSessions((prev) => [...prev, newSession]);
    setActiveId(newSession.id);
    setErrorMsg(null);
  };

  const sendQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || !activeSession || activeSession.status !== "active" || isSending) return;
    if (embeddedChunks.length === 0) {
      setErrorMsg("Upload or enter document text before asking questions.");
      return;
    }

    setErrorMsg(null);
    setIsSending(true);
    try {
      const { queryVector, results } = retrieveTopK(
        q,
        activeSession.messages,
        embeddedChunks,
        3
      );
      setLastQueryVec(queryVector);

      const { answer, mode } = await generateRAGResponse({
        provider,
        apiKey,
        query: q,
        history: activeSession.messages,
        retrieved: results,
      });

      const now = new Date().toISOString();
      const userMsg: ChatTurnMessage = {
        id: makeUuid(),
        role: "user",
        content: q,
        timestamp: now,
      };
      const assistantMsg: ChatTurnMessage = {
        id: makeUuid(),
        role: "assistant",
        content: answer,
        timestamp: now,
        mode,
        retrieved: results.map((r) => ({
          chunkId: r.chunk.id,
          similarity: r.similarity,
          preview: r.chunk.text.slice(0, 90),
        })),
      };

      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? {
                ...s,
                lastActivity: now,
                messages: [...s.messages, userMsg, assistantMsg],
              }
            : s
        )
      );
      setInput("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate response.");
    } finally {
      setIsSending(false);
    }
  };

  const clearMemory = () => {
    if (!activeSession || activeSession.status !== "active") return;
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, messages: [] } : s))
    );
  };

  const endSession = () => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id ? { ...s, status: "closed", messages: [] } : s
      )
    );
  };

  const simulateTtlExpiration = () => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id ? { ...s, status: "expired", messages: [] } : s
      )
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="border-b border-stone pb-6">
        <div className="inline-flex items-center gap-2 border border-stone bg-cream px-3 py-1 text-xs text-muted">
          <Info className="h-3.5 w-3.5 text-sage" />
          Browser RAG + EphemeralRAG Sandbox — documents, vectors, API key &amp; sessions stay in tab RAM only
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
          Live RAG + EphemeralRAG Playground
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">
          Upload a document, inspect real chunking and 32-dimensional unit vector embeddings,
          optionally connect your OpenAI or Gemini API key, then create multiple isolated sessions
          to see how EphemeralRAG remembers within a session and shares nothing across sessions.
        </p>
      </div>

      {/* Step 1: Document Ingestion, Chunking, Vectorization & LLM Config */}
      <section className="mt-8 border border-stone bg-cream/40 p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone pb-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-sage">
              Step 1 — Developer&apos;s RAG Knowledge Base (Untouched by EphemeralRAG)
            </span>
            <h2 className="mt-1 text-lg font-semibold text-ink">
              Document Upload, Chunking, Embeddings &amp; LLM
            </h2>
          </div>
          {kbReady && (
            <span className="inline-flex items-center gap-1.5 border border-sage/40 bg-sage/10 px-3 py-1 font-mono text-xs text-sage">
              <CheckCircle2 className="h-3.5 w-3.5" /> Knowledge Base Active ({embeddedChunks.length} vectors)
            </span>
          )}
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Left: Document & LLM */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted">
                Document Source ({docName})
              </label>
              <label className="cursor-pointer inline-flex items-center gap-1.5 border border-stone bg-paper px-3 py-1 text-xs font-medium text-ink hover:border-ink/50">
                <Upload className="h-3.5 w-3.5 text-sage" /> Upload .txt / .md
                <input
                  type="file"
                  accept=".txt,.md,.csv,.json,.log"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setKbReady(false);
              }}
              rows={6}
              placeholder="Paste your knowledge base text or upload a .txt / .md file..."
              className="w-full border border-stone bg-paper p-3 font-mono text-xs text-ink focus:border-ink focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="border border-stone bg-paper p-3">
                <label className="block font-mono text-[11px] text-muted">
                  Chunk Size: <strong className="text-ink">{chunkSize} chars</strong>
                </label>
                <input
                  type="range"
                  min={100}
                  max={500}
                  step={20}
                  value={chunkSize}
                  onChange={(e) => setChunkSize(Number(e.target.value))}
                  className="mt-2 w-full accent-sage"
                />
              </div>
              <div className="border border-stone bg-paper p-3">
                <label className="block font-mono text-[11px] text-muted">
                  Overlap: <strong className="text-ink">{chunkOverlap} chars</strong>
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={10}
                  value={chunkOverlap}
                  onChange={(e) => setChunkOverlap(Number(e.target.value))}
                  className="mt-2 w-full accent-sage"
                />
              </div>
            </div>

            {/* LLM Provider & API Key */}
            <div className="border border-stone bg-paper p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <KeyRound className="h-3.5 w-3.5 text-sage" /> LLM Provider (RAM-only, never saved)
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {(
                  [
                    { id: "local", label: "Local (No Key)" },
                    { id: "gemini", label: "Google Gemini" },
                    { id: "openai", label: "OpenAI" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setProvider(opt.id)}
                    className={`border py-1.5 px-2 font-medium transition ${
                      provider === opt.id
                        ? "border-ink bg-ink text-paper"
                        : "border-stone bg-cream/50 text-ink hover:border-ink/40"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {provider !== "local" && (
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={
                    provider === "openai"
                      ? "Paste OpenAI API key (sk-...)"
                      : "Paste Gemini API key (AIza...)"
                  }
                  className="w-full border border-stone bg-cream/40 px-3 py-2 font-mono text-xs text-ink focus:border-ink focus:outline-none"
                />
              )}
              <button
                type="button"
                onClick={() => setKbReady(true)}
                disabled={embeddedChunks.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 bg-sage px-4 py-2 text-sm font-medium text-paper hover:bg-sage/90 disabled:opacity-40"
              >
                Continue with Knowledge Base <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Right: Live Chunking & Vector Representation Inspector */}
          <div className="lg:col-span-6 border border-stone bg-paper flex flex-col">
            <div className="flex items-center justify-between border-b border-stone bg-cream/50 px-4 py-2.5">
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setInspectTab("chunks")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 border ${
                    inspectTab === "chunks"
                      ? "border-ink bg-paper font-semibold text-ink"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" /> Chunks ({chunks.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInspectTab("vectors")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 border ${
                    inspectTab === "vectors"
                      ? "border-ink bg-paper font-semibold text-ink"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  <Cpu className="h-3.5 w-3.5" /> Vectors (32-dim)
                </button>
              </div>
              <span className="font-mono text-[11px] text-muted">
                L2-normalized embeddings
              </span>
            </div>

            <div className="p-3 space-y-2.5 max-h-[340px] overflow-y-auto">
              {embeddedChunks.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted">
                  Enter or upload text to see chunks and vector embeddings.
                </div>
              ) : inspectTab === "chunks" ? (
                embeddedChunks.map((c) => (
                  <div key={c.id} className="border border-stone bg-cream/30 p-3 text-xs">
                    <div className="flex justify-between font-mono text-[10px] text-muted">
                      <span>CHUNK #{c.id}</span>
                      <span>
                        {c.charCount} chars · ~{c.tokenEstimate} tokens
                      </span>
                    </div>
                    <p className="mt-1 text-ink leading-relaxed">{c.text}</p>
                  </div>
                ))
              ) : (
                <>
                  {lastQueryVec && (
                    <div className="border border-sage/40 bg-sage/5 p-3 text-xs">
                      <div className="font-mono text-[10px] uppercase text-sage">
                        Latest Query Vector (32-dim)
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-ink break-all">
                        [{lastQueryVec.slice(0, 10).join(", ")}, ...]
                      </div>
                    </div>
                  )}
                  {embeddedChunks.map((c) => (
                    <div key={c.id} className="border border-stone bg-cream/30 p-3 text-xs">
                      <div className="flex justify-between font-mono text-[10px] text-muted">
                        <span>VECTOR #{c.id}</span>
                        <span>norm={c.norm}</span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slateaccent break-all">
                        [{c.vector.slice(0, 12).join(", ")}, ...]
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Step 2: EphemeralRAG Multi-Session Chat */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Session Registry Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="border border-stone bg-cream/60 p-4">
            <div className="flex items-center justify-between border-b border-stone pb-3">
              <span className="font-mono text-xs uppercase tracking-wider text-ink">
                EphemeralRAG Sessions ({sessions.length})
              </span>
              <button
                onClick={createSession}
                className="inline-flex items-center gap-1 bg-sage px-2.5 py-1 text-xs font-medium text-paper hover:bg-sage/90"
              >
                <Plus className="h-3.5 w-3.5" /> New Session
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setActiveId(s.id);
                    setErrorMsg(null);
                  }}
                  className={`w-full text-left border p-3 transition ${
                    s.id === activeSession?.id
                      ? "border-ink bg-paper"
                      : "border-stone bg-paper/60 hover:border-ink/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-ink">{s.label}</span>
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 border ${
                        s.status === "active"
                          ? "border-sage/40 text-sage"
                          : "border-maroon/40 text-maroon"
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-muted truncate">
                    {s.id}
                  </div>
                  <div className="mt-1 text-[11px] text-muted">
                    {s.messages.length} messages in RAM
                  </div>
                </button>
              ))}
            </div>
          </div>

          {activeSession && (
            <div className="border border-stone bg-paper p-4">
              <div className="font-mono text-xs uppercase tracking-wider text-muted border-b border-stone pb-2">
                SessionMetadata (Safe View)
              </div>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">status</dt>
                  <dd className="font-mono text-ink">{activeSession.status}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">message_count</dt>
                  <dd className="font-mono text-ink">{activeSession.messages.length}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">ttl_seconds</dt>
                  <dd className="font-mono text-ink">{activeSession.ttlSeconds}s</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">llm_mode</dt>
                  <dd className="font-mono text-sage">{provider}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        {/* Active Session Chat */}
        <div className="lg:col-span-8 flex flex-col border border-stone bg-paper">
          {activeSession && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone bg-cream/50 px-4 py-3">
                <div>
                  <div className="text-sm font-semibold text-ink">
                    {activeSession.label} — Isolated ConversationHistory
                  </div>
                  <div className="font-mono text-[11px] text-muted">
                    session_id: {activeSession.id}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={clearMemory}
                    disabled={activeSession.status !== "active"}
                    className="inline-flex items-center gap-1 border border-stone bg-paper px-2.5 py-1 text-xs text-ink hover:border-ink/40 disabled:opacity-40"
                  >
                    <Eraser className="h-3 w-3" /> Clear Memory
                  </button>
                  <button
                    onClick={simulateTtlExpiration}
                    disabled={activeSession.status !== "active"}
                    className="inline-flex items-center gap-1 border border-stone bg-paper px-2.5 py-1 text-xs text-slateaccent hover:border-slateaccent disabled:opacity-40"
                  >
                    <Clock className="h-3 w-3" /> Simulate TTL Expiry
                  </button>
                  <button
                    onClick={endSession}
                    disabled={activeSession.status !== "active"}
                    className="inline-flex items-center gap-1 border border-maroon/40 bg-paper px-2.5 py-1 text-xs text-maroon hover:bg-maroon/5 disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" /> End Session
                  </button>
                </div>
              </div>

              <div className="flex-1 p-4 space-y-3 min-h-[340px] max-h-[460px] overflow-y-auto">
                {activeSession.status !== "active" ? (
                  <div className="border border-dashed border-maroon/40 bg-maroon/5 p-6 text-center text-sm text-maroon">
                    Session is <strong>{activeSession.status}</strong>. All messages were
                    dropped from RAM. Create or switch to another session to continue.
                  </div>
                ) : activeSession.messages.length === 0 ? (
                  <div className="border border-dashed border-stone p-8 text-center text-sm text-muted">
                    {activeSession.label} has an empty RAM history. Ask a question about{" "}
                    <strong className="text-ink">{docName}</strong>, then switch to{" "}
                    <strong className="text-ink">New Session</strong> to compare isolation!
                  </div>
                ) : (
                  activeSession.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`border p-3 text-sm ${
                        m.role === "user"
                          ? "border-stone bg-cream/60"
                          : "border-sage/30 bg-paper"
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] text-muted">
                        <span className="uppercase">
                          {m.role} {m.mode ? `· ${m.mode}` : ""}
                        </span>
                        <span>{m.timestamp}</span>
                      </div>
                      <p className="mt-1 text-ink whitespace-pre-wrap">{m.content}</p>
                      {m.retrieved && m.retrieved.length > 0 && (
                        <div className="mt-2 border-t border-stone/70 pt-2 space-y-1">
                          <div className="font-mono text-[10px] text-muted uppercase">
                            Retrieved Chunks (Cosine Similarity):
                          </div>
                          {m.retrieved.map((r) => (
                            <div
                              key={r.chunkId}
                              className="font-mono text-[11px] text-slateaccent truncate"
                            >
                              Chunk #{r.chunkId} (sim={r.similarity.toFixed(3)}): {r.preview}...
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {errorMsg && (
                <div className="mx-4 mb-2 flex items-center gap-2 border border-maroon/40 bg-maroon/5 px-3 py-2 text-xs text-maroon">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form
                onSubmit={sendQuestion}
                className="flex gap-2 border-t border-stone bg-cream/40 p-3"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={activeSession.status !== "active" || isSending}
                  placeholder={
                    activeSession.status === "active"
                      ? `Ask ${activeSession.label} about ${docName}...`
                      : "Session terminated — create a new session"
                  }
                  className="flex-1 border border-stone bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={
                    activeSession.status !== "active" || !input.trim() || isSending
                  }
                  className="inline-flex items-center gap-1.5 bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" /> {isSending ? "Thinking..." : "Send"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
