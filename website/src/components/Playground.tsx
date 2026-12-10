import { useState } from "react";
import { Plus, Send, Trash2, Clock, Eraser, Info } from "lucide-react";

interface PlayMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

interface PlaySession {
  id: string;
  label: string;
  createdAt: string;
  lastActivity: string;
  status: "active" | "closed" | "expired";
  ttlSeconds: number;
  messages: PlayMessage[];
}

function makeUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function simulateRagAnswer(query: string, history: PlayMessage[]): string {
  const priorTopics = history
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .slice(-2);

  if (history.length === 0) {
    return `Retrieved context for "${query}". Stored Turn 1 in this session's isolated RAM.`;
  }
  return `Follow-up resolved using ${history.length} prior messages in this session (context: "${priorTopics.join(
    " -> "
  )}"). Answered "${query}".`;
}

export function Playground() {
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

  const activeSession = sessions.find((s) => s.id === activeId) ?? sessions[0];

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
  };

  const sendQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || !activeSession || activeSession.status !== "active") return;

    const now = new Date().toISOString();
    const answer = simulateRagAnswer(q, activeSession.messages);
    const userMsg: PlayMessage = {
      id: makeUuid(),
      role: "user",
      content: q,
      timestamp: now,
    };
    const assistantMsg: PlayMessage = {
      id: makeUuid(),
      role: "assistant",
      content: answer,
      timestamp: now,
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
          Local browser simulation — does not connect to a Python backend
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
          Interactive Session Isolation Playground
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Create multiple sessions, send questions, inspect independent RAM spaces, and
          test explicit closure or TTL expiration.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Session Registry Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="border border-stone bg-cream/60 p-4">
            <div className="flex items-center justify-between border-b border-stone pb-3">
              <span className="font-mono text-xs uppercase tracking-wider text-ink">
                Session Registry ({sessions.length})
              </span>
              <button
                onClick={createSession}
                className="inline-flex items-center gap-1 bg-sage px-2.5 py-1 text-xs font-medium text-paper hover:bg-sage/90"
              >
                <Plus className="h-3.5 w-3.5" /> Create Session
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setActiveId(s.id)}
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

          {/* Session Metadata Inspector */}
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
                  <dt className="text-muted">created_at</dt>
                  <dd className="font-mono text-ink truncate max-w-[160px]">
                    {activeSession.createdAt}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        {/* Active Conversation & Memory Space */}
        <div className="lg:col-span-8 flex flex-col border border-stone bg-paper">
          {activeSession && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone bg-cream/50 px-4 py-3">
                <div>
                  <div className="text-sm font-semibold text-ink">
                    {activeSession.label} — Isolated ConversationHistory
                  </div>
                  <div className="font-mono text-[11px] text-muted">
                    {activeSession.id}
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

              <div className="flex-1 p-4 space-y-3 min-h-[320px] max-h-[420px] overflow-y-auto">
                {activeSession.status !== "active" ? (
                  <div className="border border-dashed border-maroon/40 bg-maroon/5 p-6 text-center text-sm text-maroon">
                    Session is <strong>{activeSession.status}</strong>. All messages were
                    dropped from simulated RAM. Attempting to query this ID raises{" "}
                    <code className="font-mono text-xs">
                      {activeSession.status === "expired"
                        ? "SessionExpiredError"
                        : "SessionClosedError"}
                    </code>
                    .
                  </div>
                ) : activeSession.messages.length === 0 ? (
                  <div className="border border-dashed border-stone p-8 text-center text-sm text-muted">
                    No messages yet. Ask a question below to populate this session's
                    isolated memory space.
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
                        <span className="uppercase">{m.role}</span>
                        <span>{m.timestamp}</span>
                      </div>
                      <p className="mt-1 text-ink">{m.content}</p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={sendQuestion}
                className="flex gap-2 border-t border-stone bg-cream/40 p-3"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={activeSession.status !== "active"}
                  placeholder={
                    activeSession.status === "active"
                      ? "Ask a question or follow-up..."
                      : "Session terminated — create a new session to continue"
                  }
                  className="flex-1 border border-stone bg-paper px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={activeSession.status !== "active" || !input.trim()}
                  className="inline-flex items-center gap-1.5 bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" /> Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
