import { useState } from "react";
import { Lock, Plus, Trash2 } from "lucide-react";

type UserKey = "alice" | "bob" | "charlie";

interface UserSession {
  name: string;
  id: string;
  active: boolean;
  messages: string[];
}

const INITIAL: Record<UserKey, UserSession> = {
  alice: {
    name: "Session A — User Alice",
    id: "7f3c9a12-4b8e-4d1a-9f20-1c8b3e9d01a4",
    active: true,
    messages: ["User: What is Python?", "Assistant: High-level language with rich ecosystem."],
  },
  bob: {
    name: "Session B — User Bob",
    id: "2d91e408-8c1f-4e7b-a312-9b44f02c77d1",
    active: true,
    messages: ["User: What is quantum computing?", "Assistant: Computing using quantum-mechanical states."],
  },
  charlie: {
    name: "Session C — User Charlie",
    id: "9a14c210-3e5f-4b99-8d01-6f12a88c5502",
    active: true,
    messages: ["User: Explain vector databases.", "Assistant: Stores dense embeddings for similarity search."],
  },
};

export function MultiSessionSection() {
  const [sessions, setSessions] = useState<Record<UserKey, UserSession>>(INITIAL);
  const [selected, setSelected] = useState<UserKey>("alice");

  const addMessage = (key: UserKey) => {
    if (!sessions[key].active) return;
    setSessions((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        messages: [
          ...prev[key].messages,
          `User: Follow-up #${Math.floor(prev[key].messages.length / 2) + 1} (${key})`,
        ],
      },
    }));
  };

  const closeOne = (key: UserKey) => {
    setSessions((prev) => ({
      ...prev,
      [key]: { ...prev[key], active: false, messages: [] },
    }));
  };

  return (
    <section className="border-b border-stone bg-paper py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-garden">
              Strict Isolation
            </span>
            <h2 className="mt-2 font-serif text-3xl tracking-tight text-ink">
              One application. Independent conversations.
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-secondary">
              Each session owns a separate memory object. Closing Session B leaves
              Session A and Session C completely untouched.
            </p>
          </div>
          <button
            onClick={() => setSessions(INITIAL)}
            className="rounded-sm border border-stone bg-warmwhite px-3 py-1.5 text-xs text-secondary hover:text-ink"
          >
            Reset Demo
          </button>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {(["alice", "bob", "charlie"] as const).map((key) => {
            const s = sessions[key];
            const isSel = selected === key;
            return (
              <div
                key={key}
                onClick={() => setSelected(key)}
                className={`cursor-pointer rounded-sm border p-5 transition ${
                  isSel ? "border-ink bg-warmwhite shadow-sm" : "border-stone bg-cream/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    <Lock className="h-3.5 w-3.5 text-garden" />
                    {s.name}
                  </div>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 border ${
                      s.active
                        ? "border-garden/40 text-garden"
                        : "border-burgundy/40 text-burgundy"
                    }`}
                  >
                    {s.active ? "active" : "closed"}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[10px] text-muted truncate">{s.id}</div>

                <div className="mt-3 space-y-1.5 min-h-[92px]">
                  {s.active ? (
                    s.messages.map((m, i) => (
                      <div key={i} className="border border-stone bg-paper px-2.5 py-1.5 text-xs">
                        {m}
                      </div>
                    ))
                  ) : (
                    <div className="border border-dashed border-burgundy/40 bg-burgundy/5 p-3 text-xs text-burgundy">
                      Session closed. History removed from active management.
                    </div>
                  )}
                </div>

                {s.active && (
                  <div className="mt-3 flex gap-2 border-t border-stone pt-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addMessage(key);
                      }}
                      className="inline-flex items-center gap-1 border border-stone bg-paper px-2.5 py-1 text-xs text-ink hover:border-ink/40"
                    >
                      <Plus className="h-3 w-3" /> Add message
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeOne(key);
                      }}
                      className="inline-flex items-center gap-1 border border-burgundy/40 bg-paper px-2.5 py-1 text-xs text-burgundy"
                    >
                      <Trash2 className="h-3 w-3" /> Close
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
