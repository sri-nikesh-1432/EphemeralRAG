import { Check, X } from "lucide-react";

export function ProblemSolutionSection() {
  const benefits = [
    "RAM-only conversation storage (no SQLite, Postgres, or Redis).",
    "Independent session memory keyed by CSPRNG UUIDv4.",
    "Framework-independent RAGAdapter protocol.",
    "Full conversation history retained without silent truncation.",
    "Explicit session lifecycle with close() and clear().",
    "Configurable inactivity TTL expiration (1800s default).",
    "Asynchronous Python API with per-session locking.",
    "Zero mandatory external services or API keys.",
  ];

  return (
    <>
      {/* Problem Section */}
      <section className="border-b border-stone bg-cream/50 py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <span className="font-mono text-xs uppercase tracking-wider text-cognac">
              The Problem
            </span>
            <h2 className="mt-2 font-serif text-3xl tracking-tight text-ink md:text-4xl">
              Your RAG pipeline can retrieve knowledge. But can it remember the conversation?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-secondary">
              Stateless request handling passes only the latest question to your retriever
              and LLM. Follow-up pronouns become ambiguous unless prior turns are preserved.
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="rounded-sm border border-burgundy/30 bg-warmwhite p-6">
              <div className="flex items-center gap-2 font-mono text-xs uppercase text-burgundy">
                <X className="h-4 w-4" /> Stateless Request (No Memory)
              </div>
              <div className="mt-4 space-y-2 text-xs">
                <div className="border border-stone bg-cream/50 p-3">
                  <strong>Turn 1:</strong> &quot;What is machine learning?&quot;
                </div>
                <div className="border border-stone bg-cream/50 p-3">
                  <strong>Turn 2:</strong> &quot;What are its applications?&quot;
                </div>
                <div className="border border-burgundy/30 bg-burgundy/5 p-3 text-burgundy">
                  Pipeline receives only &quot;What are its applications?&quot; — prior
                  turn is gone, so &quot;its&quot; is ambiguous.
                </div>
              </div>
            </div>

            <div className="rounded-sm border border-garden/40 bg-warmwhite p-6">
              <div className="flex items-center gap-2 font-mono text-xs uppercase text-garden">
                <Check className="h-4 w-4" /> With EphemeralRAG (RAM Session)
              </div>
              <div className="mt-4 space-y-2 text-xs">
                <div className="border border-stone bg-cream/50 p-3">
                  <strong>Turn 1:</strong> &quot;What is machine learning?&quot;
                </div>
                <div className="border border-stone bg-cream/50 p-3">
                  <strong>Turn 2:</strong> &quot;What are its applications?&quot;
                </div>
                <div className="border border-garden/40 bg-garden/5 p-3 text-ink">
                  EphemeralRAG supplies Turn 1 + Turn 2 to your RAGAdapter. Your LLM
                  resolves &quot;its&quot; to machine learning.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Solution & Verified Benefits */}
      <section className="border-b border-stone bg-paper py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="font-mono text-xs uppercase tracking-wider text-garden">
                The Solution
              </span>
              <h2 className="mt-2 font-serif text-3xl tracking-tight text-ink md:text-4xl">
                One lightweight memory layer. Your existing RAG stays yours.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-secondary">
                Query rewriting, embeddings, retrieval, and LLM generation remain inside
                your pipeline. EphemeralRAG manages only the isolated conversation lifecycle.
              </p>

              <div className="mt-6 rounded-sm border border-stone bg-cream/60 p-4 font-mono text-xs leading-6 text-ink">
                User → EphemeralRAG → Developer&apos;s RAGAdapter → Query Contextualization →
                Retriever → LLM → Response
              </div>
            </div>

            <div className="lg:col-span-7 grid gap-3 sm:grid-cols-2">
              {benefits.map((item, idx) => (
                <div
                  key={item}
                  className="rounded-sm border border-stone bg-warmwhite p-4 text-sm"
                >
                  <span className="font-mono text-[11px] text-garden">
                    0{idx + 1}
                  </span>
                  <p className="mt-1 text-ink leading-relaxed">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
