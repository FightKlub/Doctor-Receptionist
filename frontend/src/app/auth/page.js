"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submitLabel = mode === "login" ? "Login" : "Sign Up";

  function handleSubmit(event) {
    event.preventDefault();

    if (!email || !password || (mode === "signup" && !fullName)) {
      return;
    }

    router.push("/home");
  }

  return (
    <main className="page-shell flex min-h-screen items-center justify-center p-4 sm:p-8">
      <section className="glass-card section-reveal w-full max-w-md rounded-3xl p-6 sm:p-8" data-delay="1">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#0c67d8]">AI Triage Assistant</p>
        <h1 className="mt-2 font-[family-name:var(--font-sora)] text-3xl font-semibold text-[#0f2742]">
          {mode === "login" ? "Welcome Back" : "Create Your Account"}
        </h1>
        <p className="mt-2 text-sm text-[#35547b]">
          {mode === "login"
            ? "Log in to continue to the triage dashboard."
            : "Sign up now. Supabase authentication can be connected next."}
        </p>

        <div className="mt-5 inline-flex rounded-full border border-[#c7d8f2] bg-[#f4f8ff] p-1">
          <button
            type="button"
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              mode === "login" ? "bg-white text-[#0c67d8] shadow-sm" : "text-[#44658c]"
            }`}
            onClick={() => setMode("login")}
          >
            Login
          </button>
          <button
            type="button"
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              mode === "signup" ? "bg-white text-[#0c67d8] shadow-sm" : "text-[#44658c]"
            }`}
            onClick={() => setMode("signup")}
          >
            Sign Up
          </button>
        </div>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          {mode === "signup" && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-[#24466d]">Full Name</span>
              <input
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="w-full rounded-xl border border-[#bfd2ef] bg-white px-4 py-3 text-[#0f2742] outline-none ring-[#0c67d8] transition focus:ring-2"
                placeholder="Alex Morgan"
              />
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-[#24466d]">Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-[#bfd2ef] bg-white px-4 py-3 text-[#0f2742] outline-none ring-[#0c67d8] transition focus:ring-2"
              placeholder="you@hospital.org"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-[#24466d]">Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-[#bfd2ef] bg-white px-4 py-3 text-[#0f2742] outline-none ring-[#0c67d8] transition focus:ring-2"
              placeholder="••••••••"
            />
          </label>

          <button
            type="submit"
            className="mt-2 w-full rounded-xl bg-[#0c67d8] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0a56b3]"
          >
            {submitLabel}
          </button>
        </form>

        <p className="mt-4 text-xs text-[#5d7899]">
          This is a frontend-only flow for now. Real authentication can be connected to Supabase next.
        </p>
      </section>
    </main>
  );
}