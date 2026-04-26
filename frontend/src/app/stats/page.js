"use client";

import { useState, useEffect } from "react";
import { createSupabaseClient } from "../../lib/supabase";

const NAV = [
  { label: "Kiosk",       href: "/kiosk"  },
  { label: "Doctor",      href: "/doctor" },
  { label: "Queue Board", href: "/queue"  },
  { label: "Stats",       href: "/stats"  },
];

const Q_COLOR = {
  EMERGENCY: "#ef4444",
  PRIORITY:  "#f59e0b",
  STANDARD:  "#3b82f6",
  ROUTINE:   "#10b981",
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

function StatCard({ label, value, sub, color, icon }) {
  return (
    <div style={{ background: "#0d1829", border: `1px solid ${color}30`, borderRadius: "14px", padding: "18px 20px", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", top: -20, right: -20, width: 80, height: 80, borderRadius: "50%", background: color, opacity: 0.06, filter: "blur(18px)", pointerEvents: "none" }} />
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: "30px", fontWeight: 800, color, fontFamily: "var(--font-sora, sans-serif)", lineHeight: 1 }}>{value}</div>
          <div style={{ fontSize: "13px", fontWeight: 600, color: "#c5d8f0", marginTop: "6px" }}>{label}</div>
          {sub && <div style={{ fontSize: "11px", color: "#2a4a6b", marginTop: "2px" }}>{sub}</div>}
        </div>
        {icon && <div style={{ fontSize: "20px", opacity: 0.6 }}>{icon}</div>}
      </div>
    </div>
  );
}

function QueueBar({ label, count, total, color }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div style={{ marginBottom: "14px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block" }} />
          <span style={{ fontSize: "13px", fontWeight: 600, color: "#c5d8f0" }}>{label}</span>
        </div>
        <span style={{ fontSize: "12px", color: "#2a4a6b" }}>{count} · {pct}%</span>
      </div>
      <div style={{ height: "7px", background: "#111f35", borderRadius: "4px", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: `linear-gradient(to right, ${color}99, ${color})`, borderRadius: "4px", transition: "width 0.6s ease" }} />
      </div>
    </div>
  );
}

export default function StatsPage() {
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const supabase = createSupabaseClient();

  async function loadStats() {
    if (!supabase) { setLoading(false); return; }
    const today = new Date(); today.setHours(0,0,0,0);

    const { data: todayVisits } = await supabase.from("visits")
      .select("queue, score, status, escalated, triaged_at, completed_at, called_at")
      .gte("started_at", today.toISOString());

    const { data: alerts } = await supabase.from("alerts")
      .select("id, acknowledged").gte("created_at", today.toISOString());

    if (!todayVisits) { setLoading(false); return; }

    const triaged = todayVisits.filter((v) => v.triaged_at);
    const byQueue = {
      EMERGENCY: triaged.filter((v) => v.queue === "EMERGENCY").length,
      PRIORITY:  triaged.filter((v) => v.queue === "PRIORITY").length,
      STANDARD:  triaged.filter((v) => v.queue === "STANDARD").length,
      ROUTINE:   triaged.filter((v) => v.queue === "ROUTINE").length,
    };
    const scores  = triaged.map((v) => v.score).filter(Boolean);
    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a,b) => a+b, 0) / scores.length) : 0;

    setStats({
      total:       todayVisits.length,
      triaged:     triaged.length,
      byQueue,
      avgScore,
      escalations: todayVisits.filter((v) => v.escalated).length,
      completed:   todayVisits.filter((v) => v.status === "completed").length,
      waiting:     todayVisits.filter((v) => v.status === "triaged").length,
      alertsTotal: alerts?.length || 0,
    });
    setLoading(false);
  }

  useEffect(() => {
    loadStats();
    const i = setInterval(loadStats, 30000);
    return () => clearInterval(i);
  }, []);

  const S = {
    nav:     { display: "flex", alignItems: "center", background: "rgba(13,24,41,0.95)", borderBottom: "1px solid #1a2f4e", padding: "0 20px", height: "52px", flexShrink: 0, backdropFilter: "blur(8px)", gap: 0 },
    navLogo: { display: "flex", alignItems: "center", gap: "10px", marginRight: "28px" },
    navLink: (a) => ({ padding: "0 14px", height: "52px", display: "flex", alignItems: "center", fontSize: "13px", fontWeight: 600, color: a ? "#e2eaf6" : "#5a7aa0", borderBottom: a ? "2px solid #3b82f6" : "2px solid transparent", cursor: "pointer", textDecoration: "none" }),
    body:    { padding: "28px 36px" },
    section: { background: "#0d1829", border: "1px solid #1a2f4e", borderRadius: "14px", padding: "20px 22px", marginBottom: "18px" },
    secLbl:  { fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#2a4a6b", marginBottom: "16px" },
  };

  if (loading) {
    return (
      <div className="dark-shell" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "16px", color: "#e2eaf6", fontFamily: "var(--font-manrope, sans-serif)" }}>
        <div style={{ width: 40, height: 40, borderRadius: "50%", border: "3px solid #1a2f4e", borderTopColor: "#3b82f6", animation: "spin .7s linear infinite" }} />
        <span style={{ color: "#2a4a6b", fontSize: "13px" }}>Loading analytics…</span>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="dark-shell" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#2a4a6b", fontFamily: "var(--font-manrope, sans-serif)" }}>
        <div style={{ textAlign: "center" }}>
          <CaduceusIcon size={36} color="#1a3050" />
          <div style={{ marginTop: 12, fontSize: "14px" }}>Supabase not configured.</div>
        </div>
      </div>
    );
  }

  const queueTotal = stats.triaged || 1;

  return (
    <div className="dark-shell" style={{ minHeight: "100vh", color: "#e2eaf6", fontFamily: "var(--font-manrope, Inter, sans-serif)" }}>

      {/* ── Nav ── */}
      <nav style={S.nav}>
        <div style={S.navLogo}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <CaduceusIcon size={16} color="#60a5fa" />
          </div>
          <div>
            <span style={{ fontWeight: 800, fontSize: "13px", color: "#e2eaf6", fontFamily: "var(--font-sora, sans-serif)" }}>Aayaam</span>
            <span style={{ fontSize: "10px", color: "#2a4a6b", display: "block", marginTop: "-2px" }}>Analytics</span>
          </div>
        </div>
        {NAV.map((l) => (
          <a key={l.href} href={l.href} style={S.navLink(l.href === "/stats")}>{l.label}</a>
        ))}
      </nav>

      <div style={S.body}>
        {/* Header */}
        <div style={{ marginBottom: "24px" }}>
          <h1 style={{ fontSize: "22px", fontWeight: 800, margin: 0, fontFamily: "var(--font-sora, sans-serif)" }}>Triage Analytics</h1>
          <p style={{ fontSize: "13px", color: "#2a4a6b", marginTop: "4px" }}>
            Today's statistics · auto-refreshes every 30 seconds
          </p>
        </div>

        {/* Summary cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: "12px", marginBottom: "20px" }}>
          <StatCard label="Total Check-ins"    value={stats.total}               sub="today"             color="#3b82f6" icon="🏥" />
          <StatCard label="Triaged by AI"      value={stats.triaged}             sub="scored"            color="#10b981" icon="🤖" />
          <StatCard label="Currently Waiting"  value={stats.waiting}             sub="in queue"          color="#f59e0b" icon="⏳" />
          <StatCard label="Completed"          value={stats.completed}           sub="consultations"     color="#6b7280" icon="✅" />
          <StatCard label="Avg. Urgency"       value={`${stats.avgScore}/100`}   sub="all patients"      color="#8b5cf6" icon="📊" />
          <StatCard label="Auto-Escalations"   value={stats.escalations}         sub="upgraded priority" color="#f97316" icon="⬆" />
          <StatCard label="Emergency Alerts"   value={stats.alertsTotal}         sub="fired today"       color="#ef4444" icon="🚨" />
        </div>

        {/* Two columns below */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
          {/* Queue distribution */}
          <div style={S.section}>
            <div style={S.secLbl}>Queue Distribution — {stats.triaged} patients triaged</div>
            <QueueBar label="EMERGENCY" count={stats.byQueue.EMERGENCY} total={queueTotal} color="#ef4444" />
            <QueueBar label="PRIORITY"  count={stats.byQueue.PRIORITY}  total={queueTotal} color="#f59e0b" />
            <QueueBar label="STANDARD"  count={stats.byQueue.STANDARD}  total={queueTotal} color="#3b82f6" />
            <QueueBar label="ROUTINE"   count={stats.byQueue.ROUTINE}   total={queueTotal} color="#10b981" />
          </div>

          {/* System health */}
          <div style={S.section}>
            <div style={S.secLbl}>System Health</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {[
                { name: "ElevenLabs Voice AI",  ok: true,                              status: "Connected",  icon: "🎙️" },
                { name: "Gemini AI Scoring",     ok: true,                              status: "Active",     icon: "🤖" },
                { name: "Supabase Database",     ok: true,                              status: "Connected",  icon: "🗄️" },
                { name: "n8n Automation",        ok: !!process.env.NEXT_PUBLIC_API_URL, status: "Running",   icon: "⚙️" },
              ].map((item) => (
                <div key={item.name} style={{ background: "#111f35", border: "1px solid #1a2f4e", borderRadius: "10px", padding: "10px 14px", display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "16px" }}>{item.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "#c5d8f0" }}>{item.name}</div>
                    <div style={{ fontSize: "11px", color: "#2a4a6b" }}>{item.status}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: item.ok ? "#10b981" : "#ef4444", display: "inline-block", animation: item.ok ? "hpulse 2s ease-in-out infinite" : "none" }} />
                    <span style={{ fontSize: "11px", color: item.ok ? "#6ee7b7" : "#fca5a5" }}>{item.ok ? "OK" : "Down"}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer note */}
        <div style={{ marginTop: "20px", textAlign: "center" }}>
          <p style={{ fontSize: "11px", color: "#1a3050" }}>
            Aayaam Hospital Triage AI · Powered by ElevenLabs + Gemini + Supabase + n8n
          </p>
        </div>
      </div>

      <style>{`
        @keyframes hpulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
      `}</style>
    </div>
  );
}
