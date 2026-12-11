import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, Terminal, ArrowRight, Database, Cpu, MessageSquare } from "lucide-react";

interface HeroSectionProps {
  onOpenPlayground: () => void;
  onOpenDocs: () => void;
}

export function HeroSection({ onOpenPlayground, onOpenDocs }: HeroSectionProps) {
  const [copied, setCopied] = useState(false);
  const [turn, setTurn] = useState<1 | 2>(2);

  const copyInstall = () => {
    navigator.clipboard?.writeText("pip install ephemeralrag");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="border-b border-stone bg-paper">
      <div className="mx-auto max-w-6xl px-6 py-16 md:py-24">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 border border-stone bg-cream px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-garden">
              <span className="h-2 w-2 rounded-full bg-garden" />
              RAM-Only Conversational Memory for Python RAG
            </div>

            <h1 className="mt-5 font-serif text-5xl leading-[1.06] tracking-tight text-ink md:text-6xl">
              Your RAG application remembers the conversation.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-secondary md:text-lg">
              EphemeralRAG gives existing Python RAG applications temporary, isolated
              conversational memory — without requiring a database, Redis instance, or
              external memory service.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={onOpenPlayground}
                className="inline-flex items-center gap-2 rounded-sm bg-ink px-5 py-2.5 text-sm font-medium text-warmwhite transition hover:bg-ink/90"
              >
                Try the Playground <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={onOpenDocs}
                className="rounded-sm border border-stone bg-warmwhite px-5 py-2.5 text-sm font-medium text-ink transition hover:border-ink/40"
              >
                Read the Documentation
              </button>
            </div>

            <div className="mt-7 inline-flex items-center gap-4 rounded-sm border border-stone bg-cream px-4 py-2.5 font-mono text-xs text-ink">
              <Terminal className="h-3.5 w-3.5 text-cognac" />
              <span>pip install ephemeralrag</span>
              <button
                onClick={copyInstall}
                className="ml-2 inline-flex items-center gap-1 text-secondary hover:text-ink"
                aria-label="Copy pip install command"
              >
                {copied ? (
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
          </motion.div>

          {/* Hero Visual: Miniature Conversation + RAM Flow */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="rounded-sm border border-stone bg-warmwhite p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-stone pb-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-garden">
                  Session Memory (RAM)
                </span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setTurn(1)}
                    className={`px-2 py-0.5 font-mono text-[10px] border ${
                      turn === 1
                        ? "border-garden bg-garden/10 text-garden font-medium"
                        : "border-stone text-muted"
                    }`}
                  >
                    Turn 1
                  </button>
                  <button
                    onClick={() => setTurn(2)}
                    className={`px-2 py-0.5 font-mono text-[10px] border ${
                      turn === 2
                        ? "border-garden bg-garden/10 text-garden font-medium"
                        : "border-stone text-muted"
                    }`}
                  >
                    Turn 2 (Follow-up)
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 text-xs">
                <div className="rounded-sm border border-stone bg-cream/60 p-3">
                  <div className="font-mono text-[10px] uppercase text-muted">User</div>
                  <p className="mt-1 text-ink">What is artificial intelligence?</p>
                </div>
                <div className="rounded-sm border border-sage/50 bg-paper p-3">
                  <div className="font-mono text-[10px] uppercase text-garden">
                    Assistant (via your LLM)
                  </div>
                  <p className="mt-1 text-ink">
                    Artificial intelligence enables machines to perform tasks that typically
                    require human intelligence.
                  </p>
                </div>

                {turn === 2 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2.5"
                  >
                    <div className="rounded-sm border border-stone bg-cream/60 p-3">
                      <div className="font-mono text-[10px] uppercase text-cognac">
                        User (Follow-up)
                      </div>
                      <p className="mt-1 text-ink">Give me its applications.</p>
                    </div>
                    <div className="rounded-sm border border-garden/40 bg-garden/5 p-3">
                      <div className="font-mono text-[10px] uppercase text-garden">
                        Assistant (Context: 2 prior messages in RAM)
                      </div>
                      <p className="mt-1 text-ink">
                        AI is used in healthcare, transportation, education, finance, and
                        many other fields.
                      </p>
                    </div>
                  </motion.div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone pt-3 text-center font-mono text-[10px] text-secondary">
                <div className="flex flex-col items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5 text-garden" />
                  <span>Full History</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <Cpu className="h-3.5 w-3.5 text-cognac" />
                  <span>RAGAdapter</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <Database className="h-3.5 w-3.5 text-muted" />
                  <span>No DB Needed</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
