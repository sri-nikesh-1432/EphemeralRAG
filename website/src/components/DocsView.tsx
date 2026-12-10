import { useState } from "react";
import { DOC_PAGES } from "../data/docsData";
import { Search } from "lucide-react";

export function DocsView() {
  const [selectedId, setSelectedId] = useState<string>(DOC_PAGES[0].id);
  const [query, setQuery] = useState("");

  const filtered = DOC_PAGES.filter(
    (p) =>
      p.title.toLowerCase().includes(query.toLowerCase()) ||
      p.summary.toLowerCase().includes(query.toLowerCase())
  );

  const active = DOC_PAGES.find((p) => p.id === selectedId) ?? DOC_PAGES[0];

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="grid gap-8 md:grid-cols-12">
        <aside className="md:col-span-4 lg:col-span-3 border-r border-stone pr-4">
          <div className="relative mb-4">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter 25 docs..."
              className="w-full border border-stone bg-paper pl-8 pr-3 py-1.5 text-xs text-ink focus:border-ink focus:outline-none"
            />
          </div>
          <nav className="space-y-1 max-h-[600px] overflow-y-auto">
            {filtered.map((page) => (
              <button
                key={page.id}
                onClick={() => setSelectedId(page.id)}
                className={`w-full text-left px-2.5 py-1.5 text-xs transition flex items-center gap-2 ${
                  page.id === active.id
                    ? "bg-cream font-semibold text-ink border-l-2 border-sage"
                    : "text-muted hover:text-ink"
                }`}
              >
                <span className="font-mono text-[10px] text-muted w-5">
                  {String(page.number).padStart(2, "0")}
                </span>
                <span className="truncate">{page.title}</span>
              </button>
            ))}
          </nav>
        </aside>

        <article className="md:col-span-8 lg:col-span-9">
          <div className="font-mono text-xs uppercase tracking-wider text-sage">
            {active.category} — Document {active.number} of {DOC_PAGES.length}
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">
            {active.title}
          </h1>
          <p className="mt-2 text-base text-muted">{active.summary}</p>

          <div className="mt-8 space-y-6 border-t border-stone pt-6">
            {active.sections.map((sec) => (
              <section key={sec.heading}>
                <h2 className="text-lg font-semibold text-ink">{sec.heading}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink/85">{sec.body}</p>
                {sec.code && (
                  <pre className="mt-3 overflow-x-auto border border-stone bg-cream p-4 font-mono text-xs text-ink">
                    <code>{sec.code}</code>
                  </pre>
                )}
              </section>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
