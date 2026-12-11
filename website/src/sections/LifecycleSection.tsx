import { useEffect, useState } from "react";
import { Clock, RotateCcw } from "lucide-react";

export function LifecycleSection() {
  const [ttl, setTtl] = useState(15);
  const [remaining, setRemaining] = useState(15);
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          setActive(false);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [active]);

  const resetTimer = (newTtl = ttl) => {
    setTtl(newTtl);
    setRemaining(newTtl);
    setActive(true);
  };

  return (
    <section className="border-b border-stone bg-cream/40 py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <span className="font-mono text-xs uppercase tracking-wider text-cognac">
              Automatic Expiration
            </span>
            <h2 className="mt-2 font-serif text-3xl tracking-tight text-ink">
              Every conversation has a lifetime.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-secondary">
              Closing a browser tab does not reliably notify the Python backend.
              EphemeralRAG uses a monotonic clock (<code className="font-mono">time.monotonic()</code>)
              to expire inactive sessions automatically, and drops all RAM sessions on process restart.
            </p>
            <div className="mt-5 space-y-2 text-xs text-secondary">
              <div>• Explicit closure: <code className="font-mono">await session.close()</code></div>
              <div>• Inactivity expiration: <code className="font-mono">session.ttl = 1800</code> (default)</div>
              <div>• Process restart: all in-memory sessions are lost</div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-sm border border-stone bg-warmwhite p-6">
            <div className="flex items-center justify-between border-b border-stone pb-3">
              <div className="flex items-center gap-2 font-mono text-xs text-ink">
                <Clock className="h-4 w-4 text-garden" />
                TTL Simulation
              </div>
              <span
                className={`font-mono text-[11px] px-2 py-0.5 border ${
                  active
                    ? "border-garden/40 text-garden bg-garden/5"
                    : "border-burgundy/40 text-burgundy bg-burgundy/5"
                }`}
              >
                {active ? `active (${remaining}s left)` : "expired"}
              </span>
            </div>

            <div className="mt-4">
              <div className="flex justify-between font-mono text-xs text-secondary">
                <span>Demo TTL: {ttl}s</span>
                <span>{Math.round((remaining / ttl) * 100)}%</span>
              </div>
              <div className="mt-2 h-2 w-full bg-cream border border-stone">
                <div
                  className={`h-full transition-all duration-500 ${
                    active ? "bg-garden" : "bg-burgundy"
                  }`}
                  style={{ width: `${(remaining / ttl) * 100}%` }}
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {[10, 15, 30].map((v) => (
                <button
                  key={v}
                  onClick={() => resetTimer(v)}
                  className={`border px-3 py-1 font-mono text-xs ${
                    ttl === v
                      ? "border-ink bg-ink text-warmwhite"
                      : "border-stone bg-paper text-ink"
                  }`}
                >
                  {v}s TTL
                </button>
              ))}
              <button
                onClick={() => resetTimer(ttl)}
                className="ml-auto inline-flex items-center gap-1 border border-stone bg-paper px-3 py-1 text-xs text-secondary hover:text-ink"
              >
                <RotateCcw className="h-3 w-3" /> Touch / Reset
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
