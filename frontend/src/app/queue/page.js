"use client";

import { useState, useEffect } from "react";

const Q = {
  EMERGENCY: { bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.4)", accent: "#ef4444", label: "#fca5a5", glow: "rgba(239,68,68,0.3)" },
  PRIORITY:  { bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.4)", accent: "#f59e0b", label: "#fde68a", glow: "rgba(245,158,11,0.3)" },
  STANDARD:  { bg: "rgba(59,130,246,0.12)", border: "rgba(59,130,246,0.4)", accent: "#3b82f6", label: "#bfdbfe", glow: "rgba(59,130,246,0.3)" },
  ROUTINE:   { bg: "rgba(16,185,129,0.12)", border: "rgba(16,185,129,0.4)", accent: "#10b981", label: "#a7f3d0", glow: "rgba(16,185,129,0.3)" },
};

function CaduceusIcon({ size = 20, color = "currentColor" }) {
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

function WaitCard({ visit }) {
  const c = Q[visit.queue] || Q.STANDARD;
  const firstName = visit.patients?.name?.split(" ")[0] || "Patient";

  return (
    <div style={{
      background: c.bg,
      border: `1.5px solid ${c.border}`,
      borderRadius: "16px",
      padding: "20px",
      position: "relative",
      overflow: "hidden",
      boxShadow: `0 4px 24px -8px ${c.glow}`,
      transition: "transform .2s",
    }}>
      {/* Background glow blob */}
      <div style={{ position: "absolute", top: -30, right: -30, width: 100, height: 100, borderRadius: "50%", background: c.accent, opacity: 0.08, filter: "blur(20px)", pointerEvents: "none" }} />

      {visit.escalated && (
        <div style={{ position: "absolute", top: 10, right: 10, background: "rgba(245,158,11,0.2)", color: "#fde68a", fontSize: "10px", fontWeight: 700, padding: "2px 8px", borderRadius: "8px", border: "1px solid rgba(245,158,11,0.3)" }}>
          ⬆ ESCALATED
        </div>
      )}

      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "12px" }}>
        <span style={{ background: c.accent, color: "#fff", padding: "3px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px" }}>
          {visit.queue}
        </span>
        <span style={{ fontSize: "42px", fontWeight: 900, color: c.accent, lineHeight: 1, opacity: 0.9 }}>
          #{visit.queue_slot}
        </span>
      </div>

      <div style={{ fontSize: "20px", fontWeight: 700, color: "#e2eaf6", marginBottom: "6px" }}>{firstName}</div>

      <div style={{ fontSize: "13px", color: c.label, display: "flex", alignItems: "center", gap: "6px" }}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.2"/>
          <path d="M6 3.5V6L7.5 7.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
        </svg>
        Est. wait ~{visit.estimated_wait_mins} min
      </div>
    </div>
  );
}

export default function QueueBoard() {
  const [visits,      setVisits]      = useState([]);
  const [lastUpdated, setLastUpdated] = useState("");
  const [now,         setNow]         = useState("");

  const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

  async function fetchQueue() {
    try {
      const r = await fetch(`${API}/brief/list/active`);
      const d = await r.json();
      setVisits(Array.isArray(d) ? d : []);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (e) { console.error("Queue board fetch failed", e); }
  }

  useEffect(() => {
    fetchQueue();
    setNow(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
    const i1 = setInterval(fetchQueue, 5000);
    const i2 = setInterval(() => setNow(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })), 10000);
    return () => { clearInterval(i1); clearInterval(i2); };
  }, []);

  const emergency = visits.filter((v) => v.queue === "EMERGENCY");
  const priority  = visits.filter((v) => v.queue === "PRIORITY");
  const standard  = visits.filter((v) => v.queue === "STANDARD");
  const routine   = visits.filter((v) => v.queue === "ROUTINE");

  return (
    <div className="dark-shell" style={{ minHeight: "100vh", color: "#e2eaf6", fontFamily: "var(--font-manrope, Inter, sans-serif)", padding: "28px 36px" }}>

      {/* ── Header ── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div style={{ width: 48, height: 48, borderRadius: "14px", background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <CaduceusIcon size={24} color="#60a5fa" />
          </div>
          <div>
            <h1 style={{ fontSize: "22px", fontWeight: 800, margin: 0, fontFamily: "var(--font-sora, sans-serif)" }}>
              Kumaraswamy Hospital
            </h1>
            <p style={{ fontSize: "13px", color: "#2a4a6b", marginTop: "2px", marginBottom: 0 }}>
              Waiting Room · Live Queue
            </p>
          </div>
        </div>

        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "32px", fontWeight: 800, fontFamily: "var(--font-sora, sans-serif)", color: "#60a5fa" }}>{now}</div>
          <div style={{ fontSize: "12px", color: "#2a4a6b" }}>{visits.length} waiting</div>
        </div>
      </div>

      {/* ── Category summary row ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px", marginBottom: "28px" }}>
        {[
          { label: "Emergency", count: emergency.length, q: "EMERGENCY" },
          { label: "Priority",  count: priority.length,  q: "PRIORITY"  },
          { label: "Standard",  count: standard.length,  q: "STANDARD"  },
          { label: "Routine",   count: routine.length,   q: "ROUTINE"   },
        ].map((cat) => {
          const c = Q[cat.q];
          return (
            <div key={cat.label} style={{ background: c.bg, border: `1.5px solid ${c.border}`, borderRadius: "14px", padding: "16px 18px", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", bottom: -16, right: -16, width: 70, height: 70, borderRadius: "50%", background: c.accent, opacity: 0.08, filter: "blur(16px)" }} />
              <div style={{ fontSize: "30px", fontWeight: 800, color: c.accent, fontFamily: "var(--font-sora, sans-serif)" }}>{cat.count}</div>
              <div style={{ fontSize: "12px", fontWeight: 700, color: c.label, letterSpacing: "0.6px", textTransform: "uppercase", marginTop: "2px" }}>{cat.label}</div>
            </div>
          );
        })}
      </div>

      {/* ── Divider ── */}
      <div style={{ height: "1px", background: "linear-gradient(to right, transparent, #1a2f4e, transparent)", marginBottom: "24px" }} />

      {/* ── Patient cards ── */}
      {visits.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingTop: "80px", gap: "16px" }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ fontSize: "28px" }}>✅</span>
          </div>
          <div style={{ fontSize: "18px", fontWeight: 700, color: "#1a3050" }}>No patients currently waiting</div>
          <div style={{ fontSize: "13px", color: "#1a3050" }}>Queue is clear</div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "14px" }}>
          {visits.map((v) => <WaitCard key={v.id} visit={v} />)}
        </div>
      )}

      {/* ── Footer ── */}
      <div style={{ position: "fixed", bottom: "16px", right: "28px", display: "flex", alignItems: "center", gap: "8px" }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", display: "inline-block", animation: "pulse .8s ease-in-out infinite" }} />
        <span style={{ fontSize: "11px", color: "#1a3050" }}>Updated {lastUpdated}</span>
      </div>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
      `}</style>
    </div>
  );
}
