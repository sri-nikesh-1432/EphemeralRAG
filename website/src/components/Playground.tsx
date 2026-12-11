import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Send,
  Trash2,
  Eraser,
  Upload,
  Layers,
  Cpu,
  KeyRound,
  PanelRightOpen,
  PanelRightClose,
  AlertCircle,
  CheckCircle2,
  Server,
  Globe,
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
  expiresInSeconds: number;
  messages: ChatTurnMessage[];
}

const SAMPLE_DOC = `Retrieval-Augmented Generation (RAG) combines information retrieval with language generation to provide answers grounded in external information. Its main components are document ingestion, chunking, embeddings, retrieval, context construction, and generation.

EphemeralRAG is a RAM-only, session-isolated conversational memory engine for Python RAG applications. Every conversation receives its own ConversationHistory keyed by a CSPRNG UUIDv4.

Sessions expire automatically after 1800 seconds of inactivity using a monotonic clock, or immediately when session.close() is called. All active RAM sessions are lost when the application process restarts.`;

function makeUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export function Playground() {
  const [backendMode, setBackendMode] = useState<"checking" | "live_python" | "browser_ram">(
    "checking"
  );
  const [clientNamespace] = useState(() => `web-${makeUuid().slice(0, 8)}`);

  // Knowledge Base & Pipeline Drawer
  const [showKbPanel, setShowKbPanel] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [docName, setDocName] = useState("Demo Knowledge Base");
  const [rawText, setRawText] = useState(SAMPLE_DOC);
  const [chunkSize, setChunkSize] = useState(240);
  const [chunkOverlap, setChunkOverlap] = useState(40);
  const [provider, setProvider] = useState<LLMProvider>("local");
  const [apiKey, setApiKey] = useState("");
  const [inspectTab, setInspectTab] = useState<"chunks" | "vectors">("chunks");

  // Sessions
  const [sessions, setSessions] = useState<PlaySession[]>(() => {
    const now = new Date().toISOString();
    return [
      {
        id: makeUuid(),
        label: "Session 1 (RAG Demo)",
        createdAt: now,
        lastActivity: now,
        status: "active",
        ttlSeconds: 1800,
        expiresInSeconds: 1800,
        messages: [
          {
            id: makeUuid(),
            role: "user",
            content: "What is RAG?",
            timestamp: now,
          },
          {
            id: makeUuid(),
            role: "assistant",
            content:
              "Retrieval-Augmented Generation combines information retrieval with language generation to provide answers grounded in external information.",
            timestamp: now,
            mode: "Demo knowledge base",
          },
        ],
      },
    ];
  });
  const [activeId, setActiveId] = useState<string>(sessions[0].id);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [closedNotice, setClosedNotice] = useState<string | null>(null);
  const [pipelineStep, setPipelineStep] = useState<string | null>(null);

  const chunks = useMemo(
    () => chunkText(rawText, chunkSize, chunkOverlap),
    [rawText, chunkSize, chunkOverlap]
  );
  const embeddedChunks = useMemo(() => embedChunks(chunks, 32), [chunks]);
  const activeSession = sessions.find((s) => s.id === activeId) ?? sessions[0];

  // Probe local FastAPI demo backend if running
  useEffect(() => {
    let cancelled = false;
    fetch(`${BACKEND_URL}/api/health`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(async () => {
        if (cancelled) return;
        setBackendMode("live_python");
        // Create an initial real backend session for this visitor namespace
        const res = await fetch(`${BACKEND_URL}/api/sessions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Client-Namespace": clientNamespace,
          },
          body: JSON.stringify({ title: "Session 1 (Live Python)" }),
        });
        if (res.ok && !cancelled) {
          const s = await res.json();
          setSessions([
            {
              id: s.session_id,
              label: s.title,
              createdAt: s.created_at,
              lastActivity: s.last_activity,
              status: s.status,
              ttlSeconds: s.ttl_seconds,
              expiresInSeconds: s.expires_in_seconds,
              messages: [],
            },
          ]);
          setActiveId(s.session_id);
        }
      })
      .catch(() => {
        if (!cancelled) setBackendMode("browser_ram");
      });
    return () => {
      cancelled = true;
    };
  }, [clientNamespace]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setDocName(file.name);
    setRawText(text);
    if (backendMode === "live_python") {
      await fetch(`${BACKEND_URL}/api/knowledge`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Client-Namespace": clientNamespace,
        },
        body: JSON.stringify({ title: file.name, content: text }),
      });
    }
  };

  const createSession = async () => {
    setErrorMsg(null);
    setClosedNotice(null);
    const label = `Session ${sessions.length + 1}`;
    if (backendMode === "live_python") {
      const res = await fetch(`${BACKEND_URL}/api/sessions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Client-Namespace": clientNamespace,
        },
        body: JSON.stringify({ title: label }),
      });
      if (res.ok) {
        const s = await res.json();
        const created: PlaySession = {
          id: s.session_id,
          label: s.title,
          createdAt: s.created_at,
          lastActivity: s.last_activity,
          status: s.status,
          ttlSeconds: s.ttl_seconds,
          expiresInSeconds: s.expires_in_seconds,
          messages: [],
        };
        setSessions((prev) => [...prev, created]);
        setActiveId(created.id);
        return;
      }
    }

    const now = new Date().toISOString();
    const created: PlaySession = {
      id: makeUuid(),
      label,
      createdAt: now,
      lastActivity: now,
      status: "active",
      ttlSeconds: 1800,
      expiresInSeconds: 1800,
      messages: [],
    };
    setSessions((prev) => [...prev, created]);
    setActiveId(created.id);
  };

  const sendQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || !activeSession || activeSession.status !== "active" || isSending) return;

    setErrorMsg(null);
    setClosedNotice(null);
    setIsSending(true);

    try {
      if (backendMode === "live_python" && provider === "local") {
        setPipelineStep("Calling EphemeralRAG Python backend (session.ask)...");
        const res = await fetch(`${BACKEND_URL}/api/sessions/${activeSession.id}/ask`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Client-Namespace": clientNamespace,
          },
          body: JSON.stringify({ query: q }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Backend error");

        const insp = await fetch(
          `${BACKEND_URL}/api/sessions/${activeSession.id}/inspect`,
          { headers: { "X-Client-Namespace": clientNamespace } }
        );
        const inspData = await insp.json();
        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSession.id
              ? {
                  ...s,
                  lastActivity: inspData.last_activity,
                  expiresInSeconds: inspData.expires_in_seconds,
                  messages: inspData.history.map((m: ChatTurnMessage) => ({
                    ...m,
                    mode: "Live Python EphemeralRAG",
                  })),
                }
              : s
          )
        );
        setInput("");
        return;
      }

      setPipelineStep("Retrieving top-K chunks & passing full session history...");
      const { results } = retrieveTopK(q, activeSession.messages, embeddedChunks, 3);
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
          preview: r.chunk.text.slice(0, 80),
        })),
      };
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? { ...s, lastActivity: now, messages: [...s.messages, userMsg, assistantMsg] }
            : s
        )
      );
      setInput("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setIsSending(false);
      setPipelineStep(null);
    }
  };

  const clearMemory = async () => {
    if (!activeSession || activeSession.status !== "active") return;
    if (backendMode === "live_python") {
      await fetch(`${BACKEND_URL}/api/sessions/${activeSession.id}/clear`, {
        method: "POST",
        headers: { "X-Client-Namespace": clientNamespace },
      });
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, messages: [] } : s))
    );
  };

  const closeSession = async (targetId: string) => {
    if (backendMode === "live_python") {
      await fetch(`${BACKEND_URL}/api/sessions/${targetId}`, {
        method: "DELETE",
        headers: { "X-Client-Namespace": clientNamespace },
      });
    }
    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetId
          ? { ...s, status: "closed", expiresInSeconds: 0, messages: [] }
          : s
      )
    );
    setClosedNotice(
      "Session closed and removed from active RAM state. Note: Python drops references for GC, though OS physical RAM zeroing is not guaranteed."
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone pb-5">
        <div>
          <div className="inline-flex items-center gap-2 border border-stone bg-cream px-2.5 py-1 font-mono text-[11px] text-secondary">
            {backendMode === "live_python" ? (
              <>
                <Server className="h-3.5 w-3.5 text-garden" />
                Connected to Live Python Backend (ephemeralrag)
              </>
            ) : (
              <>
                <Globe className="h-3.5 w-3.5 text-cognac" />
                Browser RAM Sandbox (Demo Knowledge Base · No localStorage)
              </>
            )}
          </div>
          <h1 className="mt-2 font-serif text-3xl tracking-tight text-ink">
            Interactive Playground &amp; RAM Memory Inspector
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowKbPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-sm border border-stone bg-warmwhite px-3 py-1.5 text-xs font-medium text-ink hover:border-ink/40"
          >
            <Upload className="h-3.5 w-3.5 text-cognac" />
            {showKbPanel ? "Hide Knowledge Base & LLM" : "Upload Doc / Chunking / API Key"}
          </button>
          <button
            onClick={() => setShowInspector((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-sm border border-stone bg-warmwhite px-3 py-1.5 text-xs font-medium text-ink hover:border-ink/40"
          >
            {showInspector ? (
              <>
                <PanelRightClose className="h-3.5 w-3.5 text-garden" /> Hide Inspector
              </>
            ) : (
              <>
                <PanelRightOpen className="h-3.5 w-3.5 text-garden" /> Memory Inspector
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Knowledge Base / Chunking / Vector / API Key Panel */}
      <AnimatePresence>
        {showKbPanel && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-5 grid gap-5 border border-stone bg-cream/50 p-5 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs uppercase text-garden">
                    Knowledge Base: {docName}
                  </span>
                  <label className="cursor-pointer inline-flex items-center gap-1 border border-stone bg-warmwhite px-2.5 py-1 text-xs text-ink">
                    <Upload className="h-3 w-3" /> Upload .txt / .md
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
                  onChange={(e) => setRawText(e.target.value)}
                  rows={4}
                  className="w-full border border-stone bg-warmwhite p-2.5 font-mono text-xs text-ink"
                />
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="border border-stone bg-warmwhite p-2.5">
                    <span className="font-mono text-[11px] text-secondary">
                      Chunk Size: {chunkSize}
                    </span>
                    <input
                      type="range"
                      min={100}
                      max={480}
                      step={20}
                      value={chunkSize}
                      onChange={(e) => setChunkSize(Number(e.target.value))}
                      className="mt-1 w-full accent-garden"
                    />
                  </div>
                  <div className="border border-stone bg-warmwhite p-2.5">
                    <span className="font-mono text-[11px] text-secondary">
                      Overlap: {chunkOverlap}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={10}
                      value={chunkOverlap}
                      onChange={(e) => setChunkOverlap(Number(e.target.value))}
                      className="mt-1 w-full accent-garden"
                    />
                  </div>
                </div>
                <div className="border border-stone bg-warmwhite p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                    <KeyRound className="h-3.5 w-3.5 text-cognac" /> LLM Provider (Tab RAM only)
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {(["local", "gemini", "openai"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setProvider(p)}
                        className={`border py-1 font-mono text-xs ${
                          provider === p
                            ? "border-ink bg-ink text-warmwhite"
                            : "border-stone bg-paper text-ink"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  {provider !== "local" && (
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={`Paste ${provider} API key...`}
                      className="w-full border border-stone bg-paper px-2.5 py-1.5 font-mono text-xs"
                    />
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 border border-stone bg-warmwhite flex flex-col">
                <div className="flex items-center justify-between border-b border-stone bg-cream/40 px-3 py-2 text-xs">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setInspectTab("chunks")}
                      className={`px-2 py-1 border ${
                        inspectTab === "chunks" ? "border-ink bg-paper font-medium" : "border-transparent text-secondary"
                      }`}
                    >
                      <Layers className="inline h-3 w-3 mr-1" /> Chunks ({chunks.length})
                    </button>
                    <button
                      onClick={() => setInspectTab("vectors")}
                      className={`px-2 py-1 border ${
                        inspectTab === "vectors" ? "border-ink bg-paper font-medium" : "border-transparent text-secondary"
                      }`}
                    >
                      <Cpu className="inline h-3 w-3 mr-1" /> Vectors (32-dim)
                    </button>
                  </div>
                  <span className="font-mono text-[10px] text-muted">
                    Demo knowledge base
                  </span>
                </div>
                <div className="p-3 space-y-2 max-h-[260px] overflow-y-auto text-xs">
                  {inspectTab === "chunks"
                    ? embeddedChunks.map((c) => (
                        <div key={c.id} className="border border-stone bg-paper p-2.5">
                          <div className="font-mono text-[10px] text-muted">
                            CHUNK #{c.id} · {c.charCount} chars
                          </div>
                          <p className="mt-1 text-ink">{c.text}</p>
                        </div>
                      ))
                    : embeddedChunks.map((c) => (
                        <div key={c.id} className="border border-stone bg-paper p-2.5">
                          <div className="font-mono text-[10px] text-muted">
                            VECTOR #{c.id} · norm={c.norm}
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-garden break-all">
                            [{c.vector.slice(0, 12).join(", ")}, ...]
                          </div>
                        </div>
                      ))}
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Split-Pane Interface */}
      <div className="mt-6 grid gap-5 lg:grid-cols-12">
        {/* Left Sidebar: Sessions */}
        <aside className="lg:col-span-3 space-y-3">
          <div className="rounded-sm border border-stone bg-cream/60 p-3.5">
            <div className="flex items-center justify-between border-b border-stone pb-2.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink">
                Sessions ({sessions.length})
              </span>
              <button
                onClick={createSession}
                className="inline-flex items-center gap-1 rounded-sm bg-garden px-2.5 py-1 text-xs font-medium text-warmwhite hover:bg-garden/90"
              >
                <Plus className="h-3.5 w-3.5" /> New conversation
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  onClick={() => {
                    setActiveId(s.id);
                    setErrorMsg(null);
                  }}
                  className={`cursor-pointer rounded-sm border p-2.5 transition ${
                    s.id === activeSession?.id
                      ? "border-ink bg-warmwhite shadow-sm"
                      : "border-stone bg-paper/70 hover:border-ink/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-ink truncate">
                      {s.label}
                    </span>
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 border ${
                        s.status === "active"
                          ? "border-garden/40 text-garden"
                          : "border-burgundy/40 text-burgundy"
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-muted truncate">
                    {s.id}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-secondary">
                    <span>{s.messages.length} msgs</span>
                    <span>TTL {Math.round(s.expiresInSeconds)}s</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Chat Area */}
        <section
          className={`${
            showInspector ? "lg:col-span-5" : "lg:col-span-9"
          } flex flex-col rounded-sm border border-stone bg-warmwhite`}
        >
          {activeSession && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone bg-cream/40 px-4 py-3">
                <div>
                  <div className="text-sm font-semibold text-ink">
                    {activeSession.label}
                  </div>
                  <div className="font-mono text-[10px] text-muted">
                    {docName} · {activeSession.status}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={clearMemory}
                    disabled={activeSession.status !== "active"}
                    className="inline-flex items-center gap-1 border border-stone bg-paper px-2.5 py-1 text-xs text-ink disabled:opacity-40"
                  >
                    <Eraser className="h-3 w-3" /> Clear
                  </button>
                  <button
                    onClick={() => closeSession(activeSession.id)}
                    disabled={activeSession.status !== "active"}
                    className="inline-flex items-center gap-1 border border-burgundy/40 bg-paper px-2.5 py-1 text-xs text-burgundy disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" /> Close session
                  </button>
                </div>
              </div>

              <div className="flex-1 p-4 space-y-3 min-h-[360px] max-h-[480px] overflow-y-auto">
                {closedNotice && activeSession.status !== "active" && (
                  <div className="border border-burgundy/40 bg-burgundy/5 p-4 text-xs text-burgundy">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="h-4 w-4" /> Session Closed
                    </div>
                    <p className="mt-1 leading-relaxed">{closedNotice}</p>
                  </div>
                )}

                {activeSession.status === "active" && activeSession.messages.length === 0 && (
                  <div className="border border-dashed border-stone p-8 text-center text-xs text-secondary">
                    Empty RAM history. Ask a question (e.g. &quot;What is RAG?&quot; then
                    &quot;What are its main components?&quot;).
                  </div>
                )}

                {activeSession.messages.map((m) => (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`rounded-sm border p-3 text-xs ${
                      m.role === "user"
                        ? "border-stone bg-cream/60"
                        : "border-sage/60 bg-paper"
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-muted">
                      <span className="uppercase">
                        {m.role} {m.mode ? `· ${m.mode}` : ""}
                      </span>
                      <span>{m.timestamp.slice(11, 19)}</span>
                    </div>
                    <p className="mt-1 text-ink leading-relaxed whitespace-pre-wrap">
                      {m.content}
                    </p>
                  </motion.div>
                ))}
              </div>

              {pipelineStep && (
                <div className="mx-4 mb-2 font-mono text-[11px] text-garden">
                  {pipelineStep}
                </div>
              )}

              {errorMsg && (
                <div className="mx-4 mb-2 flex items-center gap-2 border border-burgundy/40 bg-burgundy/5 px-3 py-2 text-xs text-burgundy">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form
                onSubmit={sendQuestion}
                className="flex gap-2 border-t border-stone bg-cream/30 p-3"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={activeSession.status !== "active" || isSending}
                  placeholder={
                    activeSession.status === "active"
                      ? "Ask a question or follow-up..."
                      : "Session closed — create a new conversation"
                  }
                  className="flex-1 border border-stone bg-warmwhite px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={
                    activeSession.status !== "active" || !input.trim() || isSending
                  }
                  className="inline-flex items-center gap-1.5 bg-ink px-4 py-2 text-xs font-medium text-warmwhite hover:bg-ink/90 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" /> {isSending ? "Running..." : "Send"}
                </button>
              </form>
            </>
          )}
        </section>

        {/* Right-Side Collapsible RAM Memory Inspector */}
        {showInspector && activeSession && (
          <aside className="lg:col-span-4 rounded-sm border border-stone bg-cream/60 p-4 flex flex-col">
            <div className="flex items-center justify-between border-b border-stone pb-2.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-garden">
                RAM Memory Inspector
              </span>
              <span className="font-mono text-[10px] text-secondary">
                Storage: RAM
              </span>
            </div>

            <dl className="mt-3 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-secondary">Session ID</dt>
                <dd className="font-mono text-[11px] text-ink truncate max-w-[180px]">
                  {activeSession.id}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-secondary">Status</dt>
                <dd className="font-mono text-ink">{activeSession.status}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-secondary">Messages</dt>
                <dd className="font-mono text-ink">{activeSession.messages.length}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-secondary">Created</dt>
                <dd className="font-mono text-[11px] text-ink">
                  {activeSession.createdAt.slice(11, 19)} UTC
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-secondary">Last activity</dt>
                <dd className="font-mono text-[11px] text-ink">
                  {activeSession.lastActivity.slice(11, 19)} UTC
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-secondary">Expiration (TTL)</dt>
                <dd className="font-mono text-ink">
                  {Math.round(activeSession.expiresInSeconds)}s / {activeSession.ttlSeconds}s
                </dd>
              </div>
            </dl>

            <div className="mt-4 font-mono text-[10px] uppercase tracking-wider text-secondary">
              History JSON (Passed to RAGAdapter)
            </div>
            <pre className="mt-1.5 flex-1 overflow-auto rounded-sm border border-stone bg-warmwhite p-3 font-mono text-[11px] leading-relaxed text-ink max-h-[260px]">
              {JSON.stringify(
                activeSession.messages.map((m) => ({
                  role: m.role,
                  content: m.content,
                  timestamp: m.timestamp,
                })),
                null,
                2
              )}
            </pre>

            <button
              onClick={() => closeSession(activeSession.id)}
              disabled={activeSession.status !== "active"}
              className="mt-4 w-full inline-flex items-center justify-center gap-1.5 border border-burgundy/50 bg-warmwhite py-2 text-xs font-medium text-burgundy hover:bg-burgundy/5 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" /> Close session &amp; release RAM
            </button>
          </aside>
        )}
      </div>
    </div>
  );
}
