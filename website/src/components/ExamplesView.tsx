import { useState } from "react";
import { Check, Copy } from "lucide-react";

const EXAMPLES = [
  {
    title: "1. Basic Custom RAG & Follow-up",
    file: "examples/custom_rag/basic_rag.py",
    prereq: "pip install ephemeralrag",
    output: "Q1 -> [Turn 1 | Prior messages: 0] ...\nQ2 -> [Turn 2 | Prior messages: 2] ...",
    code: `import asyncio
from ephemeralrag import CustomRAGAdapter, EphemeralRAG, RAGResponse

async def my_rag(query: str, history) -> RAGResponse:
    return RAGResponse(answer=f"Turn {len(history)//2 + 1}: {query}")

async def main():
    adapter = CustomRAGAdapter(my_rag)
    async with EphemeralRAG() as memory:
        session = memory.create_session()
        print((await session.ask("What is EphemeralRAG?", rag=adapter)).answer)
        print((await session.ask("How does its isolation work?", rag=adapter)).answer)

asyncio.run(main())`,
  },
  {
    title: "2. Two Independent Conversations",
    file: "tests/isolation/test_isolation.py",
    prereq: "pip install ephemeralrag",
    output: "Alice sees only Alice's messages; Bob sees only Bob's messages.",
    code: `async with EphemeralRAG() as memory:
    alice = memory.create_session(owner_id="alice")
    bob = memory.create_session(owner_id="bob")
    await alice.ask("Explain project Apollo", rag=adapter)
    await bob.ask("Explain Python asyncio", rag=adapter)
    assert len(alice.get_history()) == 2
    assert len(bob.get_history()) == 2`,
  },
  {
    title: "3. FastAPI Conversational RAG",
    file: "examples/fastapi/app.py",
    prereq: 'pip install "ephemeralrag[fastapi]"',
    output: "POST /sessions -> POST /sessions/{id}/ask -> DELETE /sessions/{id}",
    code: `session = rag_memory.get_session(session_id, owner_id=x_user_id)
response = await session.ask(body.query, rag=rag_adapter)`,
  },
  {
    title: "4. TTL Expiration & Manual Cleanup",
    file: "tests/lifecycle/test_lifecycle.py",
    prereq: "pip install ephemeralrag",
    output: "Expired sessions raise SessionExpiredError and are removed from active_sessions().",
    code: `cfg = Config(session={"ttl": 300, "auto_cleanup": True, "cleanup_interval": 30})
memory = EphemeralRAG(config=cfg)
expired = await memory.cleanup()`,
  },
];

export function ExamplesView() {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="border-b border-stone pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-garden">
          Runnable Code
        </span>
        <h1 className="mt-2 font-serif text-4xl tracking-tight text-ink">
          Examples Gallery
        </h1>
        <p className="mt-2 text-sm text-secondary">
          Every snippet below matches the verified API in <code className="font-mono">ephemeralrag==0.1.0</code>.
        </p>
      </div>

      <div className="mt-8 space-y-6">
        {EXAMPLES.map((ex, idx) => (
          <div key={ex.title} className="rounded-sm border border-stone bg-warmwhite p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-2xl text-ink">{ex.title}</h2>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(ex.code);
                  setCopiedIdx(idx);
                  setTimeout(() => setCopiedIdx(null), 1500);
                }}
                className="inline-flex items-center gap-1 border border-stone bg-paper px-3 py-1 text-xs text-ink"
              >
                {copiedIdx === idx ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-garden" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
            <div className="mt-1 font-mono text-[11px] text-secondary">
              {ex.file} · {ex.prereq}
            </div>
            <pre className="mt-3 overflow-x-auto rounded-sm border border-stone bg-cream p-4 font-mono text-xs text-ink">
              <code>{ex.code}</code>
            </pre>
            <div className="mt-3 font-mono text-[11px] text-garden">
              Expected: {ex.output}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
