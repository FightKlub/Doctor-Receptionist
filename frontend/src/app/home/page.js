import Link from "next/link";

const trustCards = [
  {
    title: "Private & Secure",
    detail: "Encrypted symptom intake with healthcare-grade handling.",
  },
  {
    title: "Fast Assessment",
    detail: "Receive priority routing in under a minute.",
  },
  {
    title: "Doctor Summary Ready",
    detail: "Structured output prepared for clinician handoff.",
  },
  {
    title: "Multilingual Support",
    detail: "Inclusive intake support for diverse patient groups.",
  },
];

const flowSteps = [
  {
    step: "1",
    title: "Describe symptoms",
    detail: "Use voice or text to explain how you feel.",
  },
  {
    step: "2",
    title: "Answer follow-up questions",
    detail: "Quick guided prompts improve triage accuracy.",
  },
  {
    step: "3",
    title: "Get routed to the right queue",
    detail: "You are prioritized to the most relevant care team.",
  },
];

const queueRows = [
  { label: "Emergency", wait: "Immediate" },
  { label: "Priority", wait: "8 min" },
  { label: "General", wait: "18 min" },
];

export default function HomePage() {
  return (
    <main className="page-shell">
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
        <header className="glass-card section-reveal sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3" data-delay="1">
          <div>
            <p className="font-[family-name:var(--font-sora)] text-lg font-semibold text-[#0f2742]">AI Triage Assistant</p>
            <p className="text-xs text-[#557498]">Smart Hospital Check-In</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button className="rounded-full border border-[#bcd0ed] bg-white px-3 py-2 font-medium text-[#1f446d] hover:border-[#0c67d8]">
              EN | தமிழ் | हिन्दी
            </button>
            <button className="rounded-full border border-[#bcd0ed] bg-white px-3 py-2 font-medium text-[#1f446d] hover:border-[#0c67d8]">
              Need Help?
            </button>
            <span className="rounded-full bg-[#fef1ef] px-3 py-2 text-xs font-semibold text-[#b6392d]">
              Emergency notice active
            </span>
          </div>
        </header>

        <section className="section-reveal mt-6 grid items-center gap-6 rounded-3xl border border-[#c7d8f1] bg-gradient-to-br from-white via-[#f6faff] to-[#e9f2ff] p-6 sm:p-10 lg:grid-cols-[1.2fr_0.8fr]" data-delay="2">
          <div>
            <p className="inline-flex rounded-full bg-[#dff0ff] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#1269cb]">
              Clear. Fast. Safe.
            </p>
            <h1 className="mt-4 font-[family-name:var(--font-sora)] text-3xl font-semibold leading-tight text-[#0f2742] sm:text-4xl lg:text-5xl">
              Smart Hospital Check-In & Priority Triage
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#31557e] sm:text-lg">
              Skip the waiting confusion. AI-powered voice triage that prioritizes patients instantly.
              Describe your symptoms by voice or text. We will guide you and route you quickly.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/kiosk"
                className="rounded-xl bg-[#0c67d8] px-6 py-3 text-base font-semibold text-white shadow-md shadow-[#0c67d833] transition hover:bg-[#0a56b3]"
              >
                Start Check-In
              </Link>
              <Link
                href="/kiosk"
                className="rounded-xl border border-[#afc8ea] bg-white px-6 py-3 text-base font-semibold text-[#1d4975] transition hover:border-[#0c67d8] hover:text-[#0c67d8]"
              >
                Type Instead
              </Link>
            </div>
          </div>

          <aside className="glass-card rounded-2xl p-5">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#2f5f91]">Current Estimated Wait Times</p>
            <div className="mt-3 space-y-3">
              {queueRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between rounded-xl bg-white px-4 py-3">
                  <span className="text-sm font-medium text-[#2e537b]">{row.label}</span>
                  <span className="font-[family-name:var(--font-sora)] text-sm font-semibold text-[#0f2742]">{row.wait}</span>
                </div>
              ))}
            </div>
          </aside>
        </section>

        <section className="section-reveal mt-8" data-delay="3">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {trustCards.map((card) => (
              <article key={card.title} className="glass-card rounded-2xl p-4">
                <p className="font-[family-name:var(--font-sora)] text-lg font-semibold text-[#0f2742]">{card.title}</p>
                <p className="mt-2 text-sm leading-6 text-[#3e6189]">{card.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section-reveal mt-8 rounded-3xl border border-[#c8daf2] bg-white p-6 sm:p-8" data-delay="1">
          <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold text-[#0f2742]">How It Works</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {flowSteps.map((item) => (
              <article key={item.step} className="rounded-2xl border border-[#d7e4f6] bg-[#f7fbff] p-5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0c67d8] text-sm font-bold text-white">
                  {item.step}
                </span>
                <p className="mt-3 font-semibold text-[#173a61]">{item.title}</p>
                <p className="mt-2 text-sm leading-6 text-[#40658f]">{item.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section-reveal mt-8 rounded-2xl border border-[#f2c3bf] bg-[#fff3f1] p-5" data-delay="2">
          <p className="font-[family-name:var(--font-sora)] text-lg font-semibold text-[#9f2d27]">Emergency Notice</p>
          <p className="mt-2 text-sm leading-6 text-[#8a3631]">
            If severe chest pain, collapse, heavy bleeding, or breathing trouble is present, seek immediate
            emergency staff assistance.
          </p>
        </section>

        <section className="section-reveal mt-8 rounded-3xl border border-[#c8daf2] bg-gradient-to-r from-[#eef5ff] to-[#f8fbff] p-6 sm:p-8" data-delay="3">
          <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold text-[#0f2742]">Start Interaction</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <button className="rounded-2xl bg-[#0c67d8] p-5 text-left text-white transition hover:bg-[#0a56b3]">
              <p className="text-2xl">🎤</p>
              <p className="mt-2 text-base font-semibold">Start Speaking</p>
              <p className="mt-1 text-sm text-[#dbebff]">Hands-free symptom input for speed.</p>
            </button>

            <button className="rounded-2xl border border-[#b7cfec] bg-white p-5 text-left transition hover:border-[#0c67d8]">
              <p className="text-2xl">⌨️</p>
              <p className="mt-2 text-base font-semibold text-[#1f446d]">Type Symptoms</p>
              <p className="mt-1 text-sm text-[#4a6d95]">Text entry for quiet or private environments.</p>
            </button>

            <button className="rounded-2xl border border-[#b7cfec] bg-white p-5 text-left transition hover:border-[#0c67d8]">
              <p className="text-2xl">🌐</p>
              <p className="mt-2 text-base font-semibold text-[#1f446d]">Choose Language</p>
              <p className="mt-1 text-sm text-[#4a6d95]">Switch instantly for clear communication.</p>
            </button>
          </div>
        </section>

        <section className="section-reveal mt-8 rounded-3xl border border-[#c8daf2] bg-white p-6 sm:p-8" data-delay="1">
          <h2 className="font-[family-name:var(--font-sora)] text-2xl font-semibold text-[#0f2742]">Hospital Tools</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href="/doctor" className="rounded-full border border-[#b7cfec] px-4 py-2 text-sm font-semibold text-[#1f446d] hover:border-[#0c67d8]">
              Doctor Dashboard
            </a>
            <a href="/queue" className="rounded-full border border-[#b7cfec] px-4 py-2 text-sm font-semibold text-[#1f446d] hover:border-[#0c67d8]">
              Queue Board
            </a>
            <a href="/stats" className="rounded-full border border-[#b7cfec] px-4 py-2 text-sm font-semibold text-[#1f446d] hover:border-[#0c67d8]">
              Analytics
            </a>
          </div>
        </section>

        <footer className="section-reveal mt-8 rounded-2xl border border-[#ccdbf2] bg-white p-5" data-delay="2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#486c94]">
            <p>Privacy Notice</p>
            <p>Not a final diagnosis</p>
            <p>Support</p>
            <p>Contact</p>
          </div>
        </footer>
      </div>
    </main>
  );
}