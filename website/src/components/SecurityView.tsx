export function SecurityView() {
  const points = [
    {
      title: "RAM-Only Storage (Not Disk Persistence)",
      body: "EphemeralRAG stores conversation history strictly in volatile process RAM and rejects non-memory storage backends with UnsupportedStorageError.",
    },
    {
      title: "Python Memory-Erasure Limitations",
      body: "Closing a session drops Python object references so memory can be reclaimed, but Python and OS virtual memory cannot guarantee physical RAM zeroing against core dumps or privileged inspection.",
    },
    {
      title: "Session IDs Are Not Auth Credentials",
      body: "Session IDs use CSPRNG UUIDv4, but host applications must authenticate users and pass owner_id with SecurityConfig(require_ownership=True).",
    },
    {
      title: "External LLM Data Transmission",
      body: "If your RAGAdapter sends queries and history to a cloud LLM provider, that provider's retention policies apply. Use a local LLM for strictly local execution.",
    },
    {
      title: "Single-Process & Multi-Worker Scope",
      body: "In-memory registries live inside one Python process. Multi-worker deployments require sticky routing or a single-worker process.",
    },
    {
      title: "Privacy-Preserving Observability",
      body: "Logging is opt-in (enabled=False by default) and emits only session IDs, counts, and timings — never message content or prompts.",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="border-b border-stone pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-burgundy">
          Security &amp; Privacy
        </span>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-ink">
          Honest Security Guarantees &amp; Boundaries
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-secondary">
          RAM-only storage minimizes persistence risk, but it does not claim absolute
          anonymity or physical RAM sanitization.
        </p>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {points.map((p) => (
          <div key={p.title} className="rounded-sm border border-stone bg-warmwhite p-6">
            <h2 className="font-semibold text-ink">{p.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-secondary">{p.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
