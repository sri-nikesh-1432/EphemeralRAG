import { useState } from "react";
import { Lock, Trash2, ArrowRight, ShieldCheck } from "lucide-react";

interface SimMessage {
  role: "user" | "assistant";
  content: string;
}

interface SimSession {
  id: string;
  label: string;
  status: "active" | "closed";
  messages: SimMessage[];
}

const INITIAL_SESSIONS: Record<"A" | "B", SimSession> = {
  A: {
    id: "7f3c9a12-4b8e-4d1a-9f20-1c8b3e9d01a4",
    label: "User A",
    status: "active",
    messages: [
      { role: "user", content: "What is Artificial Intelligence?" },
      {
        role: "assistant",
        content: "AI refers to systems that perform tasks requiring human-like reasoning.",
      },
    ],
  },
  B: {
    id: "2d91e408-8c1f-4e7b-a312-9b44f02c77d1",
    label: "User B",
    status: "active",
    messages: [
      { role: "user", content: "How does Python asyncio work?" },
      {
        role: "assistant",
        content: "Python asyncio uses a single-threaded event loop to schedule coroutines.",
      },
    ],
  },
};

export function ArchitectureDemo() {
  const [activeUser, setActiveUser] = useState<"A" | "B">("A");
  const [sessions, setSessions] = useState<Record<"A" | "B", SimSession>>(INITIAL_SESSIONS);
  const [lastPipelineNote, setLastPipelineNote] = useState<string>(
    "Inspecting User A's isolated ConversationHistory in RAM."
  );

  const current = sessions[activeUser];

  const sendFollowUp = () => {
    if (current.status === "closed") return;
    const followUp =
      activeUser === "A" ? "Give me its main applications" : "How do locks work in it?";
    const reply =
      activeUser === "A"
        ? "Resolved 'its' -> AI from User A's RAM history: healthcare, search, robotics."
        : "Resolved 'it' -> asyncio from User B's RAM history: asyncio.Lock serializes coroutines.";

    setSessions((prev) => ({
      ...prev,
      [activeUser]: {
        ...prev[activeUser],
        messages: [
          ...prev[activeUser].messages,
          { role: "user", content: followUp },
          { role: "assistant", content: reply },
        ],
      },
    }));
    setLastPipelineNote(
      `Executed turn for ${current.label}: read ${current.messages.length} prior messages from ${current.label}'s memory space only.`
    );
  };

  const endSession = (key: "A" | "B") => {
    setSessions((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        status: "closed",
        messages: [],
      },
    }));
    setLastPipelineNote(
      `Ended ${sessions[key].label} session: references dropped from simulated RAM.`
    );
  };

  const resetDemo = () => {
    setSessions(INITIAL_SESSIONS);
    setActiveUser("A");
    setLastPipelineNote("Reset simulated RAM spaces for User A and User B.");
  };

  return (
    <div className="border border-stone bg-cream/60 p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone pb-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-sage">
            Interactive Architecture Simulation
          </span>
          <h3 className="mt-1 text-xl font-semibold text-ink">
            Per-Session Memory Isolation in Action
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveUser("A")}
            className={`px-3 py-1.5 text-sm font-medium border transition ${
              activeUser === "A"
                ? "border-sage bg-sage text-paper"
                : "border-stone bg-paper text-ink hover:border-ink/40"
            }`}
          >
            Switch to User A
          </button>
          <button
            onClick={() => setActiveUser("B")}
            className={`px-3 py-1.5 text-sm font-medium border transition ${
              activeUser === "B"
                ? "border-slateaccent bg-slateaccent text-paper"
                : "border-stone bg-paper text-ink hover:border-ink/40"
            }`}
          >
            Switch to User B
          </button>
          <button
            onClick={resetDemo}
            className="px-3 py-1.5 text-sm border border-stone bg-paper text-muted hover:text-ink"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Architecture Flow */}
      <div className="my-6 grid grid-cols-2 gap-3 md:grid-cols-6 text-xs">
        {[
          { title: "Application", sub: `${current.label} Request` },
          { title: "EphemeralRAG", sub: "Public API" },
          { title: "Session Manager", sub: "Lock + TTL Check" },
          { title: "Isolated RAM", sub: `${current.messages.length} msgs (${current.status})` },
          { title: "RAG Adapter", sub: "Full History" },
          { title: "Retriever + LLM", sub: "RAGResponse" },
        ].map((node, idx) => (
          <div
            key={node.title}
            className="relative border border-stone bg-paper p-3 flex flex-col justify-between"
          >
            <div className="font-mono text-[10px] text-muted">0{idx + 1}</div>
            <div className="mt-1 font-semibold text-ink">{node.title}</div>
            <div className="mt-0.5 text-muted">{node.sub}</div>
            {idx < 5 && (
              <ArrowRight className="hidden md:block absolute -right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted bg-cream rounded-full" />
            )}
          </div>
        ))}
      </div>

      {/* Dual Memory Spaces */}
      <div className="grid gap-4 md:grid-cols-2">
        {(["A", "B"] as const).map((key) => {
          const s = sessions[key];
          const isSelected = activeUser === key;
          return (
            <div
              key={key}
              className={`border p-4 bg-paper transition ${
                isSelected ? "border-ink" : "border-stone opacity-85"
              }`}
            >
              <div className="flex items-center justify-between border-b border-stone pb-2">
                <div className="flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-sage" />
                  <span className="font-semibold text-sm">{s.label} Memory Space</span>
                  <span
                    className={`font-mono text-[11px] px-1.5 py-0.5 border ${
                      s.status === "active"
                        ? "border-sage/40 text-sage bg-sage/5"
                        : "border-maroon/40 text-maroon bg-maroon/5"
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
                {s.status === "active" && (
                  <button
                    onClick={() => endSession(key)}
                    className="inline-flex items-center gap-1 text-xs text-maroon hover:underline"
                  >
                    <Trash2 className="h-3 w-3" /> End Session
                  </button>
                )}
              </div>

              <div className="mt-2 font-mono text-[11px] text-muted truncate">
                session_id: {s.id}
              </div>

              <div className="mt-3 space-y-2 min-h-[120px]">
                {s.messages.length === 0 ? (
                  <div className="border border-dashed border-stone p-4 text-center text-xs text-muted">
                    Session terminated. Conversation data removed from simulated RAM.
                  </div>
                ) : (
                  s.messages.map((m, i) => (
                    <div
                      key={i}
                      className={`p-2 text-xs border ${
                        m.role === "user"
                          ? "border-stone bg-cream/60"
                          : "border-sage/20 bg-paper"
                      }`}
                    >
                      <span className="font-mono uppercase text-[10px] text-muted mr-2">
                        {m.role}:
                      </span>
                      <span className="text-ink">{m.content}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone pt-4">
        <div className="flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="h-4 w-4 text-sage shrink-0" />
          <span>{lastPipelineNote}</span>
        </div>
        <button
          onClick={sendFollowUp}
          disabled={current.status === "closed"}
          className="px-4 py-2 text-sm font-medium bg-ink text-paper hover:bg-ink/90 disabled:opacity-40"
        >
          Send Follow-up as {current.label}
        </button>
      </div>
      <p className="mt-2 text-[11px] text-muted">
        Educational frontend simulation illustrating per-session isolation and lifecycle cleanup.
      </p>
    </div>
  );
}
