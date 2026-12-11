import { useState } from "react";
import { MotionConfig } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { HeroSection } from "./sections/HeroSection";
import { ProblemSolutionSection } from "./sections/ProblemSolutionSection";
import { SixtySecondWalkthrough } from "./sections/SixtySecondWalkthrough";
import { MultiSessionSection } from "./sections/MultiSessionSection";
import { LifecycleSection } from "./sections/LifecycleSection";
import { Playground } from "./components/Playground";
import { DocsView } from "./components/DocsView";
import { ArchitectureExplorer } from "./components/ArchitectureExplorer";
import { IntegrationsView } from "./components/IntegrationsView";
import { ExamplesView } from "./components/ExamplesView";
import { SecurityView } from "./components/SecurityView";

type Route =
  | "home"
  | "playground"
  | "architecture"
  | "integrations"
  | "examples"
  | "docs"
  | "security";

export function App() {
  const [route, setRoute] = useState<Route>("home");
  const [mobileMenu, setMobileMenu] = useState(false);

  const navItems: { id: Route; label: string }[] = [
    { id: "home", label: "Product" },
    { id: "playground", label: "Playground" },
    { id: "architecture", label: "Architecture" },
    { id: "integrations", label: "Integrations" },
    { id: "examples", label: "Examples" },
    { id: "docs", label: "Documentation" },
    { id: "security", label: "Security" },
  ];

  const navigate = (r: Route) => {
    setRoute(r);
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-paper text-ink">
        {/* Sticky Translucent Navbar */}
        <header className="sticky top-0 z-30 border-b border-stone bg-paper/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-6">
            <button
              onClick={() => navigate("home")}
              className="flex items-center gap-2 text-left"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-garden inline-block" />
              <span className="font-serif text-xl tracking-tight text-ink">
                EphemeralRAG
              </span>
              <span className="font-mono text-[10px] text-secondary border border-stone bg-cream px-1.5 py-0.5">
                v0.1.0
              </span>
            </button>

            <nav className="hidden lg:flex items-center gap-5 text-xs font-medium">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={
                    route === item.id
                      ? "text-ink font-semibold"
                      : "text-secondary hover:text-ink"
                  }
                >
                  {item.label}
                </button>
              ))}
              <a
                href="https://github.com/sri-nikesh-1432/EphemeralRAG"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-secondary hover:text-ink"
              >
                GitHub <ArrowUpRight className="h-3 w-3" />
              </a>
              <button
                onClick={() => navigate("playground")}
                className="rounded-sm bg-ink px-3.5 py-1.5 text-xs font-medium text-warmwhite hover:bg-ink/90"
              >
                Get Started
              </button>
            </nav>

            <button
              onClick={() => setMobileMenu((m) => !m)}
              className="lg:hidden border border-stone bg-warmwhite p-1.5"
              aria-label="Toggle navigation"
            >
              {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>

          {mobileMenu && (
            <div className="lg:hidden border-t border-stone bg-warmwhite px-4 py-3 space-y-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className="block w-full text-left py-1.5 text-sm text-ink"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </header>

        <main className="flex-1">
          {route === "home" && (
            <>
              <HeroSection
                onOpenPlayground={() => navigate("playground")}
                onOpenDocs={() => navigate("docs")}
              />
              <ProblemSolutionSection />
              <SixtySecondWalkthrough />
              <MultiSessionSection />
              <LifecycleSection />

              {/* Final CTA */}
              <section className="bg-paper py-16">
                <div className="mx-auto max-w-4xl px-6 text-center">
                  <h2 className="font-serif text-3xl tracking-tight text-ink md:text-4xl">
                    Give your RAG application the ability to follow a conversation.
                  </h2>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button
                      onClick={() => navigate("playground")}
                      className="rounded-sm bg-ink px-5 py-2.5 text-sm font-medium text-warmwhite"
                    >
                      Explore the Playground
                    </button>
                    <a
                      href="https://pypi.org/project/ephemeralrag/0.1.0/"
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-sm border border-stone bg-warmwhite px-5 py-2.5 text-sm font-medium text-ink"
                    >
                      Install from PyPI
                    </a>
                  </div>
                </div>
              </section>
            </>
          )}
          {route === "playground" && <Playground />}
          {route === "architecture" && <ArchitectureExplorer />}
          {route === "integrations" && <IntegrationsView />}
          {route === "examples" && <ExamplesView />}
          {route === "docs" && <DocsView />}
          {route === "security" && <SecurityView />}
        </main>

        <footer className="border-t border-stone bg-cream/60 py-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-secondary">
            <div>
              <strong className="text-ink">EphemeralRAG</strong> — MIT License ·
              Give your RAG application a memory. Not a database.
            </div>
            <div className="flex flex-wrap gap-5">
              <button onClick={() => navigate("docs")} className="hover:text-ink">
                Docs
              </button>
              <button onClick={() => navigate("security")} className="hover:text-ink">
                Security
              </button>
              <a
                href="https://pypi.org/project/ephemeralrag/0.1.0/"
                target="_blank"
                rel="noreferrer"
                className="hover:text-ink"
              >
                PyPI
              </a>
              <a
                href="https://github.com/sri-nikesh-1432/EphemeralRAG"
                target="_blank"
                rel="noreferrer"
                className="hover:text-ink"
              >
                GitHub
              </a>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}

export default App;
