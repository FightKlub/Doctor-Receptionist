"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { createSupabaseClient } from "../../lib/supabase";

const QUEUE_BADGE = {
  EMERGENCY: { bg: "#fef2f2", border: "#fca5a5", text: "#991b1b", dot: "#ef4444" },
  PRIORITY:  { bg: "#fffbeb", border: "#fcd34d", text: "#92400e", dot: "#f59e0b" },
  STANDARD:  { bg: "#eff6ff", border: "#93c5fd", text: "#1d4ed8", dot: "#3b82f6" },
  ROUTINE:   { bg: "#f0fdf4", border: "#86efac", text: "#166534", dot: "#22c55e" },
  PENDING:   { bg: "#f8fafc", border: "#cbd5e1", text: "#475569", dot: "#94a3b8" },
};

const LANG_CODE = { English: "en-IN", Hindi: "hi-IN", Kannada: "kn-IN" };

/* ── Caduceus SVG ──────────────────────────────────────────── */
function CaduceusIcon({ size = 28, color = "#0a5eb0" }) {
  return (
    <svg width={size} height={Math.round(size * 1.55)} viewBox="0 0 20 31" fill="none" aria-hidden="true">
      <line x1="10" y1="2" x2="10" y2="29" stroke={color} strokeWidth="2" strokeLinecap="round"/>
      <path d="M10 8 Q17 11 10 16 Q3 21 10 26" stroke={color} strokeWidth="1.8" fill="none" strokeLinecap="round"/>
      <circle cx="10" cy="29" r="2" fill={color}/>
      <circle cx="10" cy="4" r="2" fill={color} opacity="0.45"/>
      <path d="M10 2 C7.5 0 4.5 1 5.5 4"  stroke={color} strokeWidth="1.3" fill="none" strokeLinecap="round"/>
      <path d="M10 2 C12.5 0 15.5 1 14.5 4" stroke={color} strokeWidth="1.3" fill="none" strokeLinecap="round"/>
    </svg>
  );
}

/* ── Queue status sidebar card ─────────────────────────────── */
function QueueCard() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#c4d8f5] bg-white p-6 shadow-[0_8px_32px_-12px_rgba(10,31,70,0.15)]">
      <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-gradient-to-br from-blue-100/60 to-teal-50/40 blur-2xl pointer-events-none" />
      <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#4b6a90] mb-4">Live Queue Status</p>
      <div className="space-y-3">
        {[
          { label: "Emergency", dot: "#ef4444", wait: "Immediate" },
          { label: "Priority",  dot: "#f59e0b", wait: "~8 min"    },
          { label: "Standard",  dot: "#3b82f6", wait: "~18 min"   },
          { label: "Routine",   dot: "#22c55e", wait: "~30 min"   },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between rounded-xl bg-[#f4f8ff] px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: row.dot }} />
              <span className="text-sm font-medium text-[#1e3a61]">{row.label}</span>
            </div>
            <span className="text-sm font-semibold text-[#0c1f3a]">{row.wait}</span>
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#d1fae5] bg-[#f0fdf8] px-4 py-2.5">
        <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        <p className="text-xs font-medium text-[#065f46]">AI Triage system active</p>
      </div>
    </div>
  );
}

/* ── Check-in form ─────────────────────────────────────────── */
function CheckInForm({ onSuccess }) {
  const [name,         setName]         = useState("");
  const [age,          setAge]          = useState("");
  const [language,     setLanguage]     = useState("English");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors,       setErrors]       = useState({});
  const [errorBanner,  setErrorBanner]  = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    const next = {};
    if (!name.trim())            next.name = "Required";
    if (!age || isNaN(Number(age)) || Number(age) < 1) next.age = "Enter a valid age";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setIsSubmitting(true);
    setErrorBanner("");
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/create-visit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), age: parseInt(age, 10), language }),
      });
      if (!res.ok) throw new Error("Server error");
      const { visit_id } = await res.json();
      onSuccess(visit_id, name.trim(), parseInt(age, 10), language);
    } catch {
      setErrorBanner("Something went wrong. Please try again.");
      setIsSubmitting(false);
    }
  }

  const inputCls = "w-full rounded-xl border border-[#c4d8f5] bg-[#f8fbff] px-4 py-2.5 text-sm text-[#0c1f3a] placeholder:text-[#8faec8] outline-none focus:border-[#0a5eb0] focus:ring-2 focus:ring-[#0a5eb010] transition";
  const labelCls = "block text-xs font-semibold uppercase tracking-[0.1em] text-[#4b6a90] mb-1.5";

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#c4d8f5] bg-white p-6 shadow-[0_8px_32px_-12px_rgba(10,31,70,0.15)]">
      <div className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full bg-gradient-to-tr from-teal-100/50 to-blue-50/30 blur-2xl pointer-events-none" />
      <div className="mb-5">
        <p className="font-[family-name:var(--font-sora)] text-lg font-semibold text-[#0c1f3a]">Patient Check-In</p>
        <p className="mt-1 text-sm text-[#4b6a90]">Fill in your details to begin voice triage</p>
      </div>
      {errorBanner && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <span className="text-red-500 text-sm">⚠</span>
          <p className="text-xs text-red-600 font-medium">{errorBanner}</p>
        </div>
      )}
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label className={labelCls}>Full Name</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Your full name" className={inputCls} />
          {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
        </div>
        <div>
          <label className={labelCls}>Age</label>
          <input type="number" value={age} onChange={(e) => setAge(e.target.value)}
            placeholder="Your age" min="1" max="120" className={inputCls} />
          {errors.age && <p className="mt-1 text-xs text-red-500">{errors.age}</p>}
        </div>
        <div>
          <label className={labelCls}>Preferred Language</label>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className={inputCls}>
            <option>English</option>
            <option>Hindi</option>
            <option>Kannada</option>
          </select>
        </div>
        <button type="submit" disabled={isSubmitting}
          className="mt-2 w-full rounded-xl bg-[#0a5eb0] hover:bg-[#084fa0] disabled:opacity-60 text-white font-semibold py-3 text-sm shadow-md shadow-[#0a5eb030] transition-all duration-200 active:scale-[0.98]">
          {isSubmitting ? "Starting session…" : "Begin Check-In →"}
        </button>
      </form>
    </div>
  );
}

/* ── Voice Panel — Gemini + Web Speech API ─────────────────── */
function VoicePanel({ name, age, visitId, language, onSessionEnd }) {
  // phase: idle | loading | speaking | listening | processing
  const [phase,       setPhase]    = useState("idle");
  const [conversation,setConv]     = useState([]);
  const [interimText, setInterim]  = useState("");
  const [statusMsg,   setStatus]   = useState("Press the button to begin");
  const [textInput,   setTextInput]= useState("");
  const [sttAvail,    setSttAvail] = useState(null); // null=checking | true | false

  const convRef  = useRef([]);   // always-current mirror of conversation state
  const recogRef = useRef(null);
  const API      = process.env.NEXT_PUBLIC_API_URL;
  const speechLang = LANG_CODE[language] || "en-IN";

  useEffect(() => {
    setSttAvail(!!(window.SpeechRecognition || window.webkitSpeechRecognition));
  }, []);

  // ── TTS ────────────────────────────────────────────────────
  const speak = useCallback((text, onDone) => {
    setStatus("Aayaam is speaking…");
    setPhase("speaking");
    if (!("speechSynthesis" in window)) { setTimeout(() => onDone?.(), 800); return; }
    window.speechSynthesis.cancel();
    const utt     = new SpeechSynthesisUtterance(text);
    utt.lang      = speechLang;
    utt.rate      = 0.88;
    utt.pitch     = 1.05;
    utt.volume    = 1;
    utt.onend     = () => onDone?.();
    utt.onerror   = () => onDone?.();
    window.speechSynthesis.speak(utt);
  }, [speechLang]);

  // ── Call Gemini for next agent turn ────────────────────────
  const askGemini = useCallback(async (conv) => {
    setPhase("processing");
    setStatus("Aayaam is thinking…");
    try {
      const r = await fetch(`${API}/api/chat`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ patient_name: name, patient_age: age, language, messages: conv }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json(); // { response, should_end, turn_number }
    } catch (e) {
      console.error("Gemini chat:", e.message);
      return null;
    }
  }, [API, name, age, language]);

  // ── Handle patient input (speech or text) ──────────────────
  const handlePatientInputRef = useRef(null);
  const handlePatientInput = useCallback(async (patientText) => {
    if (!patientText?.trim()) return;
    recogRef.current?.stop();
    setInterim("");
    setTextInput("");

    const newConv = [...convRef.current, { role: "patient", message: patientText.trim() }];
    setConv(newConv);
    convRef.current = newConv;

    const result = await askGemini(newConv);
    if (!result) {
      setStatus("Connection error. Please speak again.");
      setPhase("listening");
      return;
    }

    const agentMsg  = { role: "agent", message: result.response };
    const fullConv  = [...newConv, agentMsg];
    setConv(fullConv);
    convRef.current = fullConv;

    if (result.should_end) {
      speak(result.response, () => {
        setPhase("idle");
        onSessionEnd(visitId, fullConv);
      });
    } else {
      speak(result.response, () => startListeningRef.current?.());
    }
  }, [askGemini, speak, visitId, onSessionEnd]);
  handlePatientInputRef.current = handlePatientInput;

  // ── Start listening (STT) ──────────────────────────────────
  const startListeningRef = useRef(null);
  const startListening = useCallback(() => {
    setStatus("Listening… speak clearly");
    setPhase("listening");
    if (!sttAvail) return; // fallback: text input shown

    const SpeechRecog = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recog       = new SpeechRecog();
    recog.lang            = speechLang;
    recog.continuous      = false;
    recog.interimResults  = true;
    recog.maxAlternatives = 1;

    recog.onresult = (e) => {
      const transcript = Array.from(e.results).map((r) => r[0].transcript).join("");
      setInterim(transcript);
      if (e.results[e.results.length - 1].isFinal) {
        recog.stop();
        handlePatientInputRef.current(transcript);
      }
    };
    recog.onerror = (e) => {
      if (e.error === "not-allowed") { setSttAvail(false); return; }
      setInterim("");
      if (e.error !== "no-speech") setSttAvail(false);
    };
    recog.onend = () => setInterim("");
    recog.start();
    recogRef.current = recog;
  }, [sttAvail, speechLang]);
  startListeningRef.current = startListening;

  // ── Start conversation ─────────────────────────────────────
  const handleStart = useCallback(async () => {
    setPhase("loading");
    setStatus("Connecting to Aayaam…");
    setConv([]);
    convRef.current = [];

    const result = await askGemini([]);
    if (!result) {
      setPhase("idle");
      setStatus("Connection failed. Please try again.");
      return;
    }
    const greeting = { role: "agent", message: result.response };
    setConv([greeting]);
    convRef.current = [greeting];
    speak(result.response, startListening);
  }, [askGemini, speak, startListening]);

  // ── End session early ──────────────────────────────────────
  const handleEnd = useCallback(() => {
    window.speechSynthesis?.cancel();
    recogRef.current?.stop();
    onSessionEnd(visitId, convRef.current);
  }, [visitId, onSessionEnd]);

  const isActive    = phase !== "idle" && phase !== "loading";
  const isSpeaking  = phase === "speaking";
  const isListening = phase === "listening";
  const isLoading   = phase === "loading";
  const isProcessing= phase === "processing";
  const turnCount   = conversation.filter((m) => m.role === "patient").length;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#c4d8f5] bg-white p-6 shadow-[0_8px_32px_-12px_rgba(10,31,70,0.15)] flex flex-col">
      <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-blue-50/60 blur-2xl pointer-events-none" />

      <div className="text-center mb-4">
        <p className="font-[family-name:var(--font-sora)] text-xl font-semibold text-[#0c1f3a]">Hello, {name}</p>
        <p className="mt-1 text-sm text-[#4b6a90]">Our AI triage assistant will guide you</p>
      </div>

      {/* Voice orb */}
      <div className="flex justify-center my-2">
        <div className="relative">
          {(isListening || isSpeaking) && (
            <div className="absolute inset-0 rounded-full scale-125 animate-ping"
              style={{ background: isListening ? "rgba(59,130,246,0.15)" : "rgba(16,185,129,0.15)" }} />
          )}
          <div className="relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500"
            style={{
              background: isListening
                ? "linear-gradient(135deg,#1a6fcf,#0a4fa0)"
                : isSpeaking
                  ? "linear-gradient(135deg,#0d9488,#0f766e)"
                  : "linear-gradient(135deg,#3b82f6,#0a5eb0)",
              boxShadow: isListening
                ? "0 0 32px rgba(59,130,246,0.45)"
                : isSpeaking
                  ? "0 0 32px rgba(13,148,136,0.45)"
                  : "0 4px 20px rgba(10,94,176,0.25)",
            }}>
            <span className="text-3xl" aria-hidden="true">
              {isLoading || isProcessing ? "⏳" : isListening ? "🎙️" : isSpeaking ? "🔊" : "🤖"}
            </span>
          </div>
        </div>
      </div>

      {/* Status */}
      <p className="text-center text-sm text-[#4b6a90] min-h-[18px] mb-2">{statusMsg}</p>

      {/* Conversation transcript */}
      {conversation.length > 0 && (
        <div className="flex-1 max-h-44 overflow-y-auto space-y-2 mb-3 px-1">
          {conversation.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "patient" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-snug ${
                msg.role === "patient"
                  ? "bg-[#0a5eb0] text-white rounded-br-md"
                  : "bg-[#f0f6ff] text-[#0c1f3a] border border-[#dbeafe] rounded-bl-md"
              }`}>
                {msg.role === "agent" && (
                  <span className="text-[10px] font-bold text-[#0a5eb0] block mb-0.5">Aayaam</span>
                )}
                {msg.message}
              </div>
            </div>
          ))}
          {/* Interim speech text */}
          {interimText && (
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl px-3 py-2 text-sm bg-blue-100 text-[#1d4ed8] border border-blue-200 rounded-br-md italic opacity-75">
                {interimText}…
              </div>
            </div>
          )}
        </div>
      )}

      {/* Turn counter */}
      {isActive && (
        <div className="flex justify-center gap-1 mb-3">
          {[1,2,3,4,5].map((n) => (
            <span key={n} className="w-2 h-2 rounded-full transition-all duration-300"
              style={{ background: n <= turnCount ? "#0a5eb0" : "#dbeafe" }} />
          ))}
        </div>
      )}

      {/* Text input fallback (when STT not available or as supplement) */}
      {isListening && (!sttAvail || sttAvail === false) && (
        <form onSubmit={(e) => { e.preventDefault(); handlePatientInput(textInput); }} className="flex gap-2 mb-3">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Type your response…"
            autoFocus
            className="flex-1 rounded-xl border border-[#c4d8f5] bg-[#f8fbff] px-3 py-2 text-sm text-[#0c1f3a] outline-none focus:border-[#0a5eb0] transition"
          />
          <button type="submit"
            className="rounded-xl bg-[#0a5eb0] text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            disabled={!textInput.trim()}>
            Send
          </button>
        </form>
      )}

      {/* Main button */}
      {!isActive ? (
        <button onClick={handleStart} disabled={isLoading}
          className="w-full rounded-xl bg-[#0a5eb0] hover:bg-[#084fa0] disabled:opacity-60 text-white font-semibold py-3 text-sm shadow-md shadow-[#0a5eb030] transition-all duration-200 active:scale-[0.98]">
          {isLoading ? "Connecting…" : "Start Speaking"}
        </button>
      ) : (
        <button onClick={handleEnd}
          className="w-full rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 font-semibold py-2.5 text-sm transition-all duration-200 active:scale-[0.98]">
          End Session
        </button>
      )}

      {/* Browser hint */}
      {sttAvail === false && !isActive && (
        <p className="mt-2 text-center text-xs text-amber-600">
          Voice input not available in this browser. Text input will be shown.
        </p>
      )}
    </div>
  );
}

/* ── Processing panel ──────────────────────────────────────── */
function ProcessingPanel({ name }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#c4d8f5] bg-white p-8 shadow-[0_8px_32px_-12px_rgba(10,31,70,0.15)] flex flex-col items-center justify-center text-center min-h-[320px]">
      <div className="absolute inset-0 bg-gradient-to-br from-blue-50/40 to-teal-50/20 pointer-events-none" />
      <div className="relative mb-6">
        <div className="w-16 h-16 rounded-full border-4 border-[#dbeafe] border-t-[#0a5eb0] animate-spin" />
        <div className="absolute inset-0 flex items-center justify-center">
          <CaduceusIcon size={22} color="#0a5eb0" />
        </div>
      </div>
      <p className="font-[family-name:var(--font-sora)] text-lg font-semibold text-[#0c1f3a]">Analysing, {name.split(" ")[0]}</p>
      <p className="mt-2 text-sm text-[#4b6a90]">AI is scoring your symptoms…</p>
      <p className="mt-1 text-xs text-[#8faec8]">Usually takes 5–10 seconds</p>
    </div>
  );
}

/* ── Result panel ──────────────────────────────────────────── */
function ResultPanel({ name, result }) {
  const theme = QUEUE_BADGE[result.queue] || QUEUE_BADGE.PENDING;
  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#c4d8f5] bg-white p-6 shadow-[0_8px_32px_-12px_rgba(10,31,70,0.15)] space-y-5">
      <div className="absolute inset-0 pointer-events-none"
        style={{ background: `radial-gradient(ellipse 80% 50% at 50% -10%, ${theme.dot}18 0%, transparent 60%)` }} />
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full mb-3"
          style={{ background: theme.bg, border: `1.5px solid ${theme.border}` }}>
          <span className="text-2xl">✅</span>
        </div>
        <p className="font-[family-name:var(--font-sora)] text-xl font-semibold text-[#0c1f3a]">
          Check-In Complete, {name.split(" ")[0]}
        </p>
        <p className="mt-1 text-sm text-[#4b6a90]">Your care team has been notified. Please take a seat.</p>
      </div>
      <div className="flex justify-center">
        <span className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-bold border"
          style={{ background: theme.bg, borderColor: theme.border, color: theme.text }}>
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: theme.dot }} />
          {result.queue} QUEUE
        </span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[
          { value: result.queue_slot > 0 ? `#${result.queue_slot}` : "—",                          label: "Queue Slot" },
          { value: result.score       > 0 ? `${result.score}/100`  : "—",                          label: "Urgency"    },
          { value: result.estimated_wait_mins > 0 ? `~${result.estimated_wait_mins}m` : "—",        label: "Est. Wait"  },
        ].map(({ value, label }) => (
          <div key={label} className="rounded-xl border border-[#dbeafe] bg-[#f4f8ff] p-3 text-center">
            <p className="font-[family-name:var(--font-sora)] text-2xl font-bold text-[#0c1f3a]">{value}</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-[#4b6a90]">{label}</p>
          </div>
        ))}
      </div>
      {result.red_flags?.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-xs font-bold text-red-700 mb-1.5 uppercase tracking-wide">⚠ Flags Noted</p>
          {result.red_flags.map((f, i) => <p key={i} className="text-xs text-red-600">• {f}</p>)}
        </div>
      )}
      {result.score_breakdown?.length > 0 && (
        <div className="rounded-xl border border-[#dbeafe] bg-[#f4f8ff] px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#4b6a90] mb-2">Score Breakdown</p>
          {result.score_breakdown.map((line, i) => (
            <p key={i} className={`text-xs font-mono ${line.startsWith("+") ? "text-emerald-600" : "text-[#4b6a90]"}`}>
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Main flow ─────────────────────────────────────────────── */
function KioskFlow() {
  const [visitId,     setVisitId]     = useState(null);
  const [patientName, setPatientName] = useState("");
  const [patientAge,  setPatientAge]  = useState(30);
  const [patientLang, setPatientLang] = useState("English");
  const [processing,  setProcessing]  = useState(false);
  const [result,      setResult]      = useState(null);

  const supabase = useMemo(() => { try { return createSupabaseClient(); } catch { return null; } }, []);
  const API = process.env.NEXT_PUBLIC_API_URL;

  function handleCheckIn(vid, name, age, language) {
    setVisitId(vid); setPatientName(name); setPatientAge(age); setPatientLang(language);
  }

  // Supabase fallback poll (used only if process-gemini-conversation fails)
  function startSupabasePoll(vid) {
    let done = false;
    const iv = setInterval(async () => {
      try {
        const { data } = await supabase
          .from("visits")
          .select("status, queue, queue_slot, estimated_wait_mins, score, score_breakdown, red_flags")
          .eq("id", vid).single();
        if (data?.status === "triaged") {
          clearInterval(iv); done = true;
          setProcessing(false);
          setResult({
            queue:               data.queue || "STANDARD",
            queue_slot:          data.queue_slot || 0,
            score:               data.score || 0,
            estimated_wait_mins: data.estimated_wait_mins || 0,
            score_breakdown:     Array.isArray(data.score_breakdown) ? data.score_breakdown : [],
            red_flags:           Array.isArray(data.red_flags)       ? data.red_flags       : [],
          });
        }
      } catch { /* keep polling */ }
    }, 2500);
    setTimeout(() => {
      clearInterval(iv);
      if (!done) { setProcessing(false); setResult({ queue: "PENDING", queue_slot: 0, score: 0, estimated_wait_mins: 0, score_breakdown: [], red_flags: [] }); }
    }, 90000);
  }

  // Called by VoicePanel when conversation is complete
  // messages = [{role: "agent"|"patient", message: "..."}]
  async function handleSessionEnd(vid, messages) {
    setProcessing(true);

    if (messages && messages.length > 0 && API) {
      try {
        const ctrl = new AbortController();
        const tid  = setTimeout(() => ctrl.abort(), 70000);
        const r    = await fetch(`${API}/api/process-gemini-conversation`, {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ visit_id: vid, messages, patient_name: patientName }),
          signal:  ctrl.signal,
        });
        clearTimeout(tid);
        if (r.ok) {
          const data = await r.json();
          if (data.status === "triaged") {
            setProcessing(false);
            setResult({
              queue:               data.queue || "STANDARD",
              queue_slot:          data.queue_slot || 0,
              score:               data.score || 0,
              estimated_wait_mins: data.estimated_wait_mins || 0,
              score_breakdown:     data.score_breakdown || [],
              red_flags:           data.red_flags || [],
            });
            return;
          }
        }
      } catch (e) {
        console.error("process-gemini-conversation failed:", e.message);
      }
    }

    // Fallback: poll Supabase (e.g. if backend is temporarily down)
    if (supabase) { startSupabasePoll(vid); return; }
    setProcessing(false);
    setResult({ queue: "PENDING", queue_slot: 0, score: 0, estimated_wait_mins: 0, score_breakdown: [], red_flags: [] });
  }

  const showForm       = !visitId && !processing && !result;
  const showVoice      = visitId  && !processing && !result;
  const showProcessing = processing;
  const showResult     = !processing && !!result;

  return (
    <main className="page-shell min-h-screen px-4 py-8 sm:px-6">
      <div className="caduceus-watermark" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-5xl">

        <header className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#0a5eb0] shadow-md shadow-[#0a5eb030]">
              <CaduceusIcon size={22} color="white" />
            </div>
            <div>
              <p className="font-[family-name:var(--font-sora)] text-base font-bold text-[#0c1f3a]">Aayaam</p>
              <p className="text-[11px] text-[#4b6a90] -mt-0.5">Kumaraswamy Hospital</p>
            </div>
          </div>
          <nav className="hidden sm:flex items-center gap-1">
            {[{ label: "Doctor", href: "/doctor" }, { label: "Queue Board", href: "/queue" }, { label: "Stats", href: "/stats" }].map((l) => (
              <a key={l.href} href={l.href}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#4b6a90] hover:bg-[#f0f6ff] hover:text-[#0a5eb0] transition">
                {l.label}
              </a>
            ))}
          </nav>
        </header>

        <div className="mb-7">
          <h1 className="font-[family-name:var(--font-sora)] text-3xl sm:text-4xl font-bold text-[#0c1f3a] leading-tight">
            Smart Hospital <span className="text-[#0a5eb0]">Self Check-In</span>
          </h1>
          <p className="mt-2 text-base text-[#4b6a90]">
            Speak with our AI triage assistant and get your queue priority in under a minute.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-6">
          <QueueCard />
          {showForm       && <CheckInForm onSuccess={handleCheckIn} />}
          {showVoice      && <VoicePanel name={patientName} age={patientAge} visitId={visitId} language={patientLang} onSessionEnd={handleSessionEnd} />}
          {showProcessing && <ProcessingPanel name={patientName} />}
          {showResult     && <ResultPanel name={patientName} result={result} />}
        </div>

        <div className="mt-6">
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 flex items-start gap-3">
            <span className="text-red-500 text-lg leading-none mt-0.5">⚕</span>
            <div>
              <p className="text-sm font-semibold text-red-700">Emergency?</p>
              <p className="mt-0.5 text-xs text-red-600">
                For chest pain, collapse, heavy bleeding, or severe breathing difficulty — approach a staff member immediately. Do not use this kiosk.
              </p>
            </div>
          </div>
        </div>

        <footer className="mt-6 text-center text-xs text-[#8faec8]">
          Data is encrypted and used only for triage purposes · Not a clinical diagnosis
        </footer>
      </div>
    </main>
  );
}

export default function KioskPage() {
  return <KioskFlow />;
}
