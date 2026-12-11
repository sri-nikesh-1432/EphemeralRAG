import { useEffect, useState } from "react";
import { Play, Pause, RotateCcw, StepForward } from "lucide-react";

const STEPS = [
  {
    title: "1. User asks a question",
    detail: "Your application calls await session.ask('What is RAG?', rag=adapter).",
    ram: "[]",
  },
  {
    title: "2. Session stores Turn 1 in RAM",
    detail: "After the adapter responds, EphemeralRAG appends both user and assistant messages to this session's isolated ConversationHistory.",
    ram: "[User: 'What is RAG?', Assistant: 'RAG combines retrieval and generation.']",
  },
  {
    title: "3. A follow-up arrives",
    detail: "The user asks 'What are its main components?' without repeating 'RAG'.",
    ram: "[User: 'What is RAG?', Assistant: '...'] + Query: 'What are its main components?'",
  },
  {
    title: "4. EphemeralRAG supplies full history",
    detail: "ContextAssembler validates ordering and passes the complete prior history to your RAGAdapter.",
    ram: "Adapter receives (query='What are its main components?', history=[Turn 1])",
  },
  {
    title: "5. Your RAG pipeline answers",
    detail: "Your retriever and LLM resolve 'its' using the supplied history and return a grounded RAGResponse.",
    ram: "[Turn 1, Turn 2] stored chronologically in RAM",
  },
  {
    title: "6. Session closes or expires",
    detail: "Calling await session.close() or reaching inactivity TTL removes the session from active RAM management.",
    ram: "Session removed (status: closed | expired)",
  },
];

export function SixtySecondWalkthrough() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setStep((prev) => {
        if (prev >= STEPS.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 2200);
    return () => clearInterval(timer);
  }, [playing]);

  const current = STEPS[step];

  return (
    <section className="border-b border-stone bg-cream/40 py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-garden">
              Interactive Walkthrough
            </span>
            <h2 className="mt-2 font-serif text-3xl tracking-tight text-ink">
              Understand EphemeralRAG in 60 seconds.
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-sm bg-ink px-3.5 py-1.5 text-xs font-medium text-warmwhite"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? "Pause" : "Play"}
            </button>
            <button
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              disabled={step >= STEPS.length - 1}
              className="inline-flex items-center gap-1 rounded-sm border border-stone bg-warmwhite px-3 py-1.5 text-xs text-ink disabled:opacity-40"
            >
              <StepForward className="h-3.5 w-3.5" /> Next
            </button>
            <button
              onClick={() => {
                setPlaying(false);
                setStep(0);
              }}
              className="inline-flex items-center gap-1 rounded-sm border border-stone bg-warmwhite px-3 py-1.5 text-xs text-secondary"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-6">
          {STEPS.map((s, idx) => (
            <button
              key={s.title}
              onClick={() => {
                setPlaying(false);
                setStep(idx);
              }}
              className={`text-left rounded-sm border p-3 text-xs transition ${
                idx === step
                  ? "border-garden bg-warmwhite font-medium text-ink shadow-sm"
                  : idx < step
                  ? "border-sage bg-paper text-secondary"
                  : "border-stone bg-paper/60 text-muted"
              }`}
            >
              <div className="font-mono text-[10px] text-garden">STEP {idx + 1}</div>
              <div className="mt-1">{s.title.replace(/^\d+\.\s*/, "")}</div>
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-sm border border-stone bg-warmwhite p-6">
          <div className="text-base font-semibold text-ink">{current.title}</div>
          <p className="mt-1.5 text-sm text-secondary">{current.detail}</p>
          <div className="mt-4 rounded-sm border border-stone bg-cream px-4 py-2.5 font-mono text-xs text-ink">
            <span className="text-garden mr-2">RAM State:</span>
            {current.ram}
          </div>
        </div>
      </div>
    </section>
  );
}
