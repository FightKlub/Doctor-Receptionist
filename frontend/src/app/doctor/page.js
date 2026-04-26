"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createSupabaseClient } from "../../lib/supabase";

const Q_COLOR = {
  EMERGENCY: { accent: "#ff4757", bg: "rgba(255,71,87,0.12)",  border: "rgba(255,71,87,0.35)",  glow: "rgba(255,71,87,0.4)"  },
  PRIORITY:  { accent: "#ffa502", bg: "rgba(255,165,2,0.12)",  border: "rgba(255,165,2,0.35)",  glow: "rgba(255,165,2,0.3)"  },
  STANDARD:  { accent: "#3b82f6", bg: "rgba(59,130,246,0.12)", border: "rgba(59,130,246,0.35)", glow: "rgba(59,130,246,0.25)" },
  ROUTINE:   { accent: "#2ed573", bg: "rgba(46,213,115,0.1)",  border: "rgba(46,213,115,0.3)",  glow: "rgba(46,213,115,0.2)"  },
};

const DUMMY_QUEUE = [
  { id: "d1", queue: "EMERGENCY", queue_slot: 1,  score: 88, estimated_wait_mins: 0,  escalated: false, times_pushed_back: 0, protected: false, started_at: new Date(Date.now()-8*60000).toISOString(),  triaged_at: new Date(Date.now()-6*60000).toISOString(),  patients: { name: "Priya Nair",      age: 67 }, pre_visit_brief: { chief_complaint: "Acute chest pain radiating to left arm with shortness of breath for 30 minutes", vital_concerns: ["Possible STEMI", "SpO2 dropping"], key_risk_factors: ["Hypertension", "Diabetes", "Age > 65"], symptom_timeline: "Sudden onset 30 min ago while resting.", preliminary_assessment: "High suspicion of ACS. Immediate ECG and troponin required.", suggested_questions: ["Any prior cardiac history?", "Current medications?"] } },
  { id: "d2", queue: "PRIORITY",  queue_slot: 2,  score: 71, estimated_wait_mins: 16, escalated: true,  times_pushed_back: 1, protected: false, started_at: new Date(Date.now()-22*60000).toISOString(), triaged_at: new Date(Date.now()-18*60000).toISOString(), patients: { name: "Rajan Menon",     age: 45 }, pre_visit_brief: { chief_complaint: "Severe abdominal pain with nausea, unable to walk", vital_concerns: ["BP 90/60", "Rigidity of abdomen"], key_risk_factors: ["Previous appendectomy", "IBD"], symptom_timeline: "Worsening over last 4 hours", preliminary_assessment: "Possible perforated bowel or ischemic event. Urgent surgical review.", suggested_questions: ["Last bowel movement?", "Any vomiting blood?"] } },
  { id: "d3", queue: "PRIORITY",  queue_slot: 3,  score: 63, estimated_wait_mins: 24, escalated: false, times_pushed_back: 2, protected: false, started_at: new Date(Date.now()-15*60000).toISOString(), triaged_at: new Date(Date.now()-12*60000).toISOString(), patients: { name: "Suja Thomas",     age: 32 }, pre_visit_brief: { chief_complaint: "High fever 104°F with neck stiffness and photophobia", vital_concerns: ["Suspected meningitis signs"], key_risk_factors: ["Unvaccinated", "Recent viral illness"], symptom_timeline: "Rapid onset over 6 hours", preliminary_assessment: "Rule out bacterial meningitis immediately. LP prep needed.", suggested_questions: ["Rash present?", "Travel history?"] } },
  { id: "d4", queue: "STANDARD",  queue_slot: 4,  score: 44, estimated_wait_mins: 32, escalated: false, times_pushed_back: 0, protected: false, started_at: new Date(Date.now()-30*60000).toISOString(), triaged_at: new Date(Date.now()-27*60000).toISOString(), patients: { name: "Arjun Pillai",    age: 28 }, pre_visit_brief: { chief_complaint: "Deep laceration on right forearm requiring sutures", vital_concerns: ["Active bleeding controlled with pressure"], key_risk_factors: ["None significant"], symptom_timeline: "Injury 45 minutes ago", preliminary_assessment: "Wound management and tetanus prophylaxis required.", suggested_questions: ["How deep is the wound?", "Tetanus vaccination history?"] } },
  { id: "d5", queue: "STANDARD",  queue_slot: 5,  score: 38, estimated_wait_mins: 40, escalated: false, times_pushed_back: 3, protected: true,  started_at: new Date(Date.now()-50*60000).toISOString(), triaged_at: new Date(Date.now()-45*60000).toISOString(), patients: { name: "Meera Krishnan",  age: 55 }, pre_visit_brief: { chief_complaint: "Persistent migraine with visual aura unresponsive to OTC medication", vital_concerns: ["BP elevated 150/95"], key_risk_factors: ["History of migraines", "Hypertension"], symptom_timeline: "Started this morning, 6 hours ago", preliminary_assessment: "IV antiemetics and pain management. Rule out secondary causes.", suggested_questions: ["Any changes in pattern vs usual migraines?", "Neurological symptoms?"] } },
  { id: "d6", queue: "ROUTINE",   queue_slot: 6,  score: 22, estimated_wait_mins: 48, escalated: false, times_pushed_back: 0, protected: false, started_at: new Date(Date.now()-60*60000).toISOString(), triaged_at: new Date(Date.now()-55*60000).toISOString(), patients: { name: "Dev Kumar",       age: 22 }, pre_visit_brief: { chief_complaint: "Sore throat and mild fever for 2 days, difficulty swallowing", vital_concerns: [], key_risk_factors: ["Possible strep throat"], symptom_timeline: "Gradual onset over 2 days", preliminary_assessment: "Likely viral pharyngitis. Rapid strep test and symptomatic management.", suggested_questions: ["Any sick contacts?", "Vaccination status?"] } },
];

const NAV = [
  { label: "Kiosk",       href: "/kiosk"  },
  { label: "Doctor",      href: "/doctor" },
  { label: "Queue Board", href: "/queue"  },
  { label: "Stats",       href: "/stats"  },
];

function timeSince(iso) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diff < 1) return "just now";
  return diff === 1 ? "1 min ago" : `${diff} min ago`;
}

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

function StatCard({ label, value, color, sub }) {
  return (
    <div style={{
      background: "rgba(13,24,41,0.7)", border: `1px solid ${color}40`,
      borderRadius: "12px", padding: "14px 18px", flex: 1, minWidth: 0,
      borderTop: `3px solid ${color}`,
    }}>
      <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: `${color}99`, marginBottom: "4px" }}>{label}</div>
      <div style={{ fontSize: "28px", fontWeight: 800, color, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: "11px", color: "#3a5a7a", marginTop: "4px" }}>{sub}</div>}
    </div>
  );
}

export default function DoctorDashboard() {
  const [queue,        setQueue]        = useState([]);
  const [selectedId,   setSelectedId]   = useState(null);
  const [briefData,    setBriefData]    = useState(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [alerts,       setAlerts]       = useState([]);
  const [lastRefresh,  setLastRefresh]  = useState(new Date());
  const [movedUp,      setMovedUp]      = useState({});   // { visitId: true } — recently moved up
  const [movedDown,    setMovedDown]    = useState({});   // { visitId: true } — recently pushed back
  const [n8nStatus,    setN8nStatus]    = useState(null); // null | "loading" | "ok" | "error"
  const [n8nMsg,       setN8nMsg]       = useState("");
  const [simResult,    setSimResult]    = useState(null);
  const [simLoading,   setSimLoading]   = useState(false);
  const [useDummy,     setUseDummy]     = useState(false);

  const prevSlotsRef = useRef({});
  const API      = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const supabase = createSupabaseClient();

  const fetchQueue = useCallback(async () => {
    try {
      const r = await fetch(`${API}/brief/list/active`);
      const d = await r.json();
      const newQueue = Array.isArray(d) ? d : [];
      setLastRefresh(new Date());

      // Detect position changes vs previous render
      const up = {}, down = {};
      newQueue.forEach((v) => {
        const prev = prevSlotsRef.current[v.id];
        if (prev !== undefined && prev !== v.queue_slot) {
          if (v.queue_slot < prev) up[v.id]   = true;
          else                      down[v.id] = true;
        }
        prevSlotsRef.current[v.id] = v.queue_slot;
      });
      if (Object.keys(up).length)   { setMovedUp(up);   setTimeout(() => setMovedUp({}),   2200); }
      if (Object.keys(down).length) { setMovedDown(down); setTimeout(() => setMovedDown({}), 2200); }

      setUseDummy(newQueue.length === 0);
      setQueue(newQueue);
    } catch {
      setUseDummy(true);
      setQueue([]);
    }
  }, [API]);

  const fetchAlerts = useCallback(async () => {
    try {
      const r = await fetch(`${API}/internal/alerts`);
      const d = await r.json();
      setAlerts(Array.isArray(d) ? d : []);
    } catch { /* silent */ }
  }, [API]);

  const fetchBrief = useCallback(async (id) => {
    setBriefLoading(true);
    try {
      const r = await fetch(`${API}/brief/${id}`);
      setBriefData(await r.json());
    } catch { /* silent */ }
    setBriefLoading(false);
  }, [API]);

  const callPatient = async (visitId, e) => {
    e?.stopPropagation();
    await fetch(`${API}/queue/${visitId}/call`, { method: "PATCH" });
    setSelectedId(null); setBriefData(null); fetchQueue();
  };

  const acknowledgeAlert = async (alertId) => {
    await fetch(`${API}/internal/${alertId}/acknowledge`, { method: "PATCH" });
    fetchAlerts();
  };

  const triggerN8nEscalationCheck = async () => {
    setN8nStatus("loading"); setN8nMsg("");
    try {
      const r    = await fetch(`${API}/internal/check-escalations`);
      const data = await r.json();
      setN8nStatus("ok");
      setN8nMsg(data.message || `Checked. Escalated: ${data.escalated?.length || 0}`);
    } catch (e) {
      setN8nStatus("error");
      setN8nMsg(e.message || "Request failed");
    }
    setTimeout(() => setN8nStatus(null), 6000);
  };

  const runSimulation = async (scenario) => {
    setSimLoading(true); setSimResult(null);
    try {
      const r    = await fetch(`${API}/internal/simulate`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      const data = await r.json();
      setSimResult(data);
    } catch (e) {
      setSimResult({ ok: false, error: e.message });
    }
    setSimLoading(false);
  };

  const triggerN8nTestEmergency = async () => {
    setN8nStatus("loading"); setN8nMsg("");
    try {
      const r    = await fetch(`${API}/internal/alert`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patient_name: "TEST PATIENT", score: 95, queue: "EMERGENCY", chief_complaint: "Test emergency alert from dashboard" }),
      });
      const data = await r.json();
      setN8nStatus("ok");
      setN8nMsg(data.status === "alert_saved" ? "Test emergency alert created" : JSON.stringify(data));
      fetchAlerts();
    } catch (e) {
      setN8nStatus("error");
      setN8nMsg(e.message || "Request failed");
    }
    setTimeout(() => setN8nStatus(null), 6000);
  };

  useEffect(() => {
    fetchQueue(); fetchAlerts();
    if (!supabase) return;
    const ch = supabase.channel("doctor-queue")
      .on("postgres_changes", { event: "*",      schema: "public", table: "visits" }, () => fetchQueue())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "alerts" }, () => fetchAlerts())
      .subscribe();
    const t1 = setInterval(fetchQueue,  20000);
    const t2 = setInterval(fetchAlerts, 10000);
    return () => { supabase.removeChannel(ch); clearInterval(t1); clearInterval(t2); };
  }, []);

  useEffect(() => {
    if (selectedId) {
      if (useDummy) {
        const d = DUMMY_QUEUE.find((v) => v.id === selectedId);
        setBriefData(d || null);
      } else {
        fetchBrief(selectedId);
      }
    }
  }, [selectedId, useDummy]);

  const displayQueue = useDummy ? DUMMY_QUEUE : queue;
  const emergencyCount = displayQueue.filter((v) => v.queue === "EMERGENCY").length;
  const priorityCount  = displayQueue.filter((v) => v.queue === "PRIORITY").length;
  const standardCount  = displayQueue.filter((v) => v.queue === "STANDARD").length;
  const routineCount   = displayQueue.filter((v) => v.queue === "ROUTINE").length;
  const avgWait  = displayQueue.length ? Math.round(displayQueue.reduce((s, v) => s + (v.estimated_wait_mins || 0), 0) / displayQueue.length) : 0;
  const avgScore = displayQueue.length ? Math.round(displayQueue.reduce((s, v) => s + (v.score || 0), 0) / displayQueue.length) : 0;

  const selectedVisit = selectedId ? displayQueue.find((v) => v.id === selectedId) : null;
  const brief = useDummy ? selectedVisit?.pre_visit_brief : briefData?.pre_visit_brief;
  const briefPatient = useDummy ? selectedVisit : briefData;

  const QBadge = ({ queue: q }) => {
    const c = Q_COLOR[q] || Q_COLOR.STANDARD;
    return (
      <span style={{ background: c.bg, color: c.accent, border: `1px solid ${c.border}`, padding: "2px 9px", borderRadius: "20px", fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px" }}>
        {q}
      </span>
    );
  };

  const sidebarCards = [...displayQueue].sort((a, b) => (a.queue_slot || 99) - (b.queue_slot || 99));

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "#060e1c", color: "#dde8f5", fontFamily: "var(--font-manrope, Inter, sans-serif)", overflow: "hidden" }}>

      {/* ── Nav ── */}
      <nav style={{ display: "flex", alignItems: "center", background: "rgba(8,16,30,0.97)", borderBottom: "1px solid #0f1f35", padding: "0 20px", height: "52px", flexShrink: 0, backdropFilter: "blur(12px)", zIndex: 20, gap: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginRight: "28px" }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <CaduceusIcon size={16} color="#60a5fa" />
          </div>
          <div>
            <span style={{ fontWeight: 800, fontSize: "13px", color: "#dde8f5", fontFamily: "var(--font-sora, sans-serif)" }}>Aayaam</span>
            <span style={{ fontSize: "10px", color: "#2a4a6b", display: "block", marginTop: "-2px" }}>Clinical Dashboard</span>
          </div>
        </div>
        {NAV.map((l) => (
          <a key={l.href} href={l.href} style={{ padding: "0 14px", height: "52px", display: "flex", alignItems: "center", fontSize: "13px", fontWeight: 600, color: l.href === "/doctor" ? "#dde8f5" : "#4a6a8f", borderBottom: l.href === "/doctor" ? "2px solid #3b82f6" : "2px solid transparent", cursor: "pointer", textDecoration: "none" }}>
            {l.label}
          </a>
        ))}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px" }}>
          {useDummy && (
            <span style={{ fontSize: "10px", background: "rgba(255,165,2,0.15)", color: "#ffa502", border: "1px solid rgba(255,165,2,0.3)", borderRadius: "6px", padding: "3px 8px", fontWeight: 700 }}>
              DEMO DATA
            </span>
          )}
          <span style={{ fontSize: "11px", color: "#2a4a6b" }}>Updated {timeSince(lastRefresh.toISOString())}</span>
        </div>
      </nav>

      {/* ── Stats header ── */}
      <div style={{ display: "flex", gap: "10px", padding: "12px 18px", background: "rgba(8,14,26,0.8)", borderBottom: "1px solid #0f1f35", flexShrink: 0 }}>
        <StatCard label="Total Patients" value={displayQueue.length} color="#3b82f6" sub="Active queue" />
        <StatCard label="Emergency"      value={emergencyCount}      color="#ff4757" sub={emergencyCount > 0 ? "Needs attention" : "None critical"} />
        <StatCard label="Priority"       value={priorityCount}       color="#ffa502" sub="Urgent cases" />
        <StatCard label="Standard"       value={standardCount}       color="#3b82f6" sub="Scheduled" />
        <StatCard label="Routine"        value={routineCount}        color="#2ed573" sub="Non-urgent" />
        <StatCard label="Avg Wait"       value={`${avgWait}m`}       color="#a78bfa" sub="Per patient" />
        <StatCard label="Avg Score"      value={avgScore}            color="#22d3ee" sub="Triage score" />
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>

        {/* ── Sidebar ── */}
        <div style={{ width: "320px", background: "#080f1c", borderRight: "1px solid #0f1f35", display: "flex", flexDirection: "column", overflow: "hidden", flexShrink: 0 }}>
          <div style={{ padding: "12px 16px 10px", borderBottom: "1px solid #0f1f35", flexShrink: 0 }}>
            <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "1.2px", textTransform: "uppercase", color: "#2a4a6b" }}>Patient Queue</div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
            {sidebarCards.length === 0 ? (
              <div style={{ padding: "24px 12px", color: "#2a4a6b", fontSize: "13px", textAlign: "center" }}>
                <CaduceusIcon size={28} color="#0f1f35" />
                <div style={{ marginTop: 8 }}>No patients in queue</div>
              </div>
            ) : sidebarCards.map((v) => {
              const c         = Q_COLOR[v.queue] || Q_COLOR.STANDARD;
              const isEmerg   = v.queue === "EMERGENCY";
              const isActive  = v.id === selectedId;
              const wentUp    = movedUp[v.id];
              const wentDown  = movedDown[v.id];

              return (
                <div
                  key={v.id}
                  onClick={() => setSelectedId(v.id)}
                  className={isEmerg ? "emergency-card" : ""}
                  style={{
                    padding: "11px 13px", borderRadius: "12px", cursor: "pointer", marginBottom: "6px",
                    background: isActive ? `${c.bg}` : isEmerg ? "rgba(255,71,87,0.06)" : "rgba(255,255,255,0.02)",
                    border: isActive ? `1px solid ${c.border}` : isEmerg ? `1px solid rgba(255,71,87,0.3)` : "1px solid rgba(255,255,255,0.05)",
                    boxShadow: isEmerg ? `0 0 18px ${c.glow}` : "none",
                    animation: isEmerg ? "emergencyPulse 2s ease-in-out infinite" : wentUp ? "slideUp 0.4s ease" : "none",
                    transition: "all .2s ease",
                    position: "relative",
                  }}
                >
                  {/* Position change badge */}
                  {(wentUp || wentDown) && (
                    <div style={{
                      position: "absolute", top: -10, right: 10,
                      background: wentUp ? "#2ed573" : "#ffa502",
                      color: "#000", fontSize: "11px", fontWeight: 800,
                      padding: "2px 7px", borderRadius: "8px",
                      animation: "badgePop 0.3s ease",
                    }}>
                      {wentUp ? "↑ Moved Up" : "↓ Pushed Back"}
                    </div>
                  )}

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "5px" }}>
                    <QBadge queue={v.queue} />
                    <span style={{ fontSize: "20px", fontWeight: 800, color: isEmerg ? "#ff4757" : "#1a3050", fontVariantNumeric: "tabular-nums" }}>#{v.queue_slot}</span>
                  </div>

                  <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "3px", color: isEmerg ? "#ffccd0" : "#dde8f5", display: "flex", alignItems: "center", gap: "6px" }}>
                    {v.patients?.name}
                    {v.escalated && (
                      <span style={{ fontSize: "9px", background: "rgba(255,165,2,0.2)", color: "#ffa502", borderRadius: "5px", padding: "1px 5px", fontWeight: 700 }}>⬆ESC</span>
                    )}
                    {v.protected && (
                      <span style={{ fontSize: "9px", background: "rgba(46,213,115,0.15)", color: "#2ed573", borderRadius: "5px", padding: "1px 5px", fontWeight: 700 }}>🛡 PROT</span>
                    )}
                  </div>

                  <div style={{ fontSize: "12px", color: "#3a5a7a", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <span>Age {v.patients?.age}</span>
                    <span>·</span>
                    <span style={{ color: isEmerg ? "#ff6b7a" : "#3a5a7a" }}>Score {v.score}</span>
                    <span>·</span>
                    <span>~{v.estimated_wait_mins}m wait</span>
                  </div>

                  {v.times_pushed_back > 0 && (
                    <div style={{ fontSize: "11px", color: "#ffa50288", marginTop: "3px" }}>
                      Pushed back {v.times_pushed_back}×
                    </div>
                  )}

                  <div style={{ display: "flex", gap: "6px", marginTop: "8px" }}>
                    <button
                      onClick={(e) => { e.stopPropagation(); if (!useDummy) callPatient(v.id, e); }}
                      style={{
                        flex: 1, padding: "6px", background: isEmerg ? "rgba(255,71,87,0.15)" : "rgba(59,130,246,0.1)",
                        border: `1px solid ${isEmerg ? "rgba(255,71,87,0.4)" : "rgba(59,130,246,0.3)"}`,
                        borderRadius: "7px", color: isEmerg ? "#ff6b7a" : "#60a5fa",
                        fontWeight: 700, fontSize: "11px", cursor: "pointer",
                      }}
                    >
                      📢 Call
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Main panel ── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflowY: "auto", padding: "20px 26px" }}>

          {/* Emergency alerts */}
          {alerts.length > 0 && (
            <div style={{ marginBottom: "18px" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#ff4757aa", marginBottom: "8px" }}>
                🚨 Active Alerts
              </div>
              {alerts.map((a) => (
                <div key={a.id} style={{
                  background: "rgba(255,71,87,0.1)", border: "1px solid rgba(255,71,87,0.4)",
                  borderRadius: "10px", padding: "12px 16px", marginBottom: "8px",
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  animation: "emergencyPulse 2s ease-in-out infinite",
                  boxShadow: "0 0 22px rgba(255,71,87,0.25)",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div style={{ width: 9, height: 9, borderRadius: "50%", background: "#ff4757", animation: "blinkDot 1s infinite" }} />
                    <div>
                      <span style={{ fontSize: "13px", fontWeight: 700, color: "#ff4757" }}>EMERGENCY — {a.patient_name}</span>
                      <span style={{ fontSize: "12px", color: "#ff9aa2", marginLeft: "10px" }}>Score {a.score}</span>
                      {a.chief_complaint && <span style={{ fontSize: "12px", color: "#5a7aa0", marginLeft: "10px" }}>{a.chief_complaint}</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => acknowledgeAlert(a.id)}
                    style={{ background: "transparent", border: "1px solid rgba(255,71,87,0.5)", color: "#ff4757", padding: "4px 14px", borderRadius: "7px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}
                  >
                    Acknowledge
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Selected patient brief */}
          {selectedId && briefPatient ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "22px", flexWrap: "wrap", padding: "16px 20px", background: "rgba(13,24,41,0.6)", border: "1px solid #0f1f35", borderRadius: "14px" }}>
                <div style={{
                  width: 48, height: 48, borderRadius: "12px",
                  background: (Q_COLOR[briefPatient.queue] || Q_COLOR.STANDARD).bg,
                  border: `1px solid ${(Q_COLOR[briefPatient.queue] || Q_COLOR.STANDARD).border}`,
                  display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                }}>
                  <CaduceusIcon size={22} color={(Q_COLOR[briefPatient.queue] || Q_COLOR.STANDARD).accent} />
                </div>
                <div style={{ flex: 1 }}>
                  <h1 style={{ fontSize: "20px", fontWeight: 800, margin: 0, fontFamily: "var(--font-sora, sans-serif)", color: "#dde8f5" }}>
                    {briefPatient.patients?.name}
                  </h1>
                  <div style={{ fontSize: "12px", color: "#3a5a7a", marginTop: "3px" }}>
                    Age {briefPatient.patients?.age} · Slot #{briefPatient.queue_slot} · Score {briefPatient.score}/100 · ~{briefPatient.estimated_wait_mins}m wait
                    {briefPatient.times_pushed_back > 0 && ` · Pushed back ${briefPatient.times_pushed_back}×`}
                  </div>
                </div>
                <QBadge queue={briefPatient.queue} />
                {!useDummy && (
                  <button
                    onClick={(e) => callPatient(briefPatient.id, e)}
                    style={{ padding: "8px 18px", background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.35)", borderRadius: "9px", color: "#60a5fa", fontWeight: 700, cursor: "pointer", fontSize: "13px" }}
                  >
                    📢 Call Patient
                  </button>
                )}
              </div>

              {briefLoading ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "60px 0", gap: "14px", color: "#3a5a7a" }}>
                  <div style={{ width: 36, height: 36, borderRadius: "50%", border: "3px solid #0f1f35", borderTopColor: "#3b82f6", animation: "spin 0.7s linear infinite" }} />
                  Loading brief…
                </div>
              ) : brief ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>

                  <div style={{ background: "rgba(13,24,41,0.7)", border: "1px solid #0f1f35", borderLeft: "3px solid #3b82f6", borderRadius: "10px", padding: "14px 18px" }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#3b82f660", marginBottom: "6px" }}>Chief Complaint</div>
                    <div style={{ fontSize: "15px", fontWeight: 600, color: "#c0d8f0", lineHeight: 1.6 }}>{brief.chief_complaint}</div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                    <div style={{ background: "rgba(13,24,41,0.7)", border: "1px solid #0f1f35", borderRadius: "10px", padding: "14px" }}>
                      <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#2a4a6b", marginBottom: "8px" }}>Symptom Timeline</div>
                      <div style={{ fontSize: "13px", color: "#5a7aa0", lineHeight: 1.7 }}>{brief.symptom_timeline}</div>
                    </div>
                    <div style={{ background: "rgba(13,24,41,0.7)", border: "1px solid #0f1f35", borderRadius: "10px", padding: "14px" }}>
                      <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#2a4a6b", marginBottom: "8px" }}>Vital Concerns</div>
                      {brief.vital_concerns?.length > 0 ? brief.vital_concerns.map((c, i) => (
                        <div key={i} style={{ fontSize: "13px", color: "#fca5a5", padding: "3px 0", display: "flex", gap: "6px", alignItems: "flex-start" }}>
                          <span style={{ marginTop: "1px" }}>⚠</span><span>{c}</span>
                        </div>
                      )) : <div style={{ fontSize: "13px", color: "#2a4a6b" }}>No immediate vital concerns</div>}
                    </div>
                  </div>

                  {brief.key_risk_factors?.length > 0 && (
                    <div style={{ background: "rgba(13,24,41,0.7)", border: "1px solid #0f1f35", borderRadius: "10px", padding: "14px" }}>
                      <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#2a4a6b", marginBottom: "8px" }}>Key Risk Factors</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        {brief.key_risk_factors.map((f, i) => (
                          <span key={i} style={{ background: "rgba(255,165,2,0.12)", color: "#ffa502", border: "1px solid rgba(255,165,2,0.3)", padding: "3px 10px", borderRadius: "20px", fontSize: "12px" }}>{f}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ background: "rgba(13,24,41,0.7)", border: "1px solid #0f1f35", borderLeft: "3px solid #0d9e7d", borderRadius: "10px", padding: "14px 18px" }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#0d9e7d70", marginBottom: "6px" }}>Preliminary Assessment</div>
                    <div style={{ fontSize: "13px", color: "#5a7aa0", lineHeight: 1.8 }}>{brief.preliminary_assessment}</div>
                  </div>

                  {brief.suggested_questions?.length > 0 && (
                    <div style={{ background: "rgba(13,24,41,0.7)", border: "1px solid #0f1f35", borderRadius: "10px", padding: "14px" }}>
                      <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#2a4a6b", marginBottom: "8px" }}>Suggested Questions</div>
                      {brief.suggested_questions.map((q, i, arr) => (
                        <div key={i} style={{ display: "flex", gap: "10px", padding: "8px 0", borderBottom: i < arr.length - 1 ? "1px solid #0a1624" : "none" }}>
                          <span style={{ color: "#3b82f6", fontWeight: 700, minWidth: "20px", fontSize: "13px" }}>{i + 1}.</span>
                          <span style={{ fontSize: "13px", color: "#5a7aa0" }}>{q}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {!useDummy && briefData?.score_breakdown?.length > 0 && (
                    <div style={{ background: "rgba(13,24,41,0.7)", border: "1px solid #0f1f35", borderRadius: "10px", padding: "14px" }}>
                      <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#2a4a6b", marginBottom: "8px" }}>Score Breakdown</div>
                      <div style={{ fontFamily: "monospace", fontSize: "12px" }}>
                        {briefData.score_breakdown.map((line, i) => (
                          <div key={i} style={{ color: line.startsWith("+") ? "#6ee7b7" : "#2a4a6b", padding: "1px 0" }}>{line}</div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ background: "rgba(13,24,41,0.7)", border: "1px solid #0f1f35", borderRadius: "10px", padding: "14px", color: "#3a5a7a", fontSize: "13px" }}>
                  Brief not yet available — check back in a few seconds.
                </div>
              )}
            </>
          ) : (
            /* Welcome / n8n test panel */
            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "22px 24px", background: "rgba(13,24,41,0.6)", border: "1px solid #0f1f35", borderRadius: "14px" }}>
                <CaduceusIcon size={38} color="#1a3050" />
                <div>
                  <div style={{ fontSize: "17px", fontWeight: 700, color: "#2a4a6b" }}>Select a patient from the queue</div>
                  <div style={{ fontSize: "13px", color: "#1a3050", marginTop: "3px" }}>Click any card in the sidebar to view the AI-generated pre-visit brief.</div>
                </div>
              </div>

              {/* Pipeline simulation panel */}
              <div style={{ background: "rgba(13,24,41,0.6)", border: "1px solid #0f1f35", borderRadius: "14px", padding: "20px 22px" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#2a4a6b", marginBottom: "4px" }}>
                  Pipeline Simulation
                </div>
                <div style={{ fontSize: "12px", color: "#2a4a6b", marginBottom: "14px" }}>
                  Sends a mock conversation through Gemini scoring → brief generation → n8n (if EMERGENCY). Creates a real visit in the database.
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "14px" }}>
                  {[
                    { scenario: "emergency", label: "🚨 Emergency",  color: "#ff4757" },
                    { scenario: "priority",  label: "⚡ Priority",   color: "#ffa502" },
                    { scenario: "standard",  label: "🔵 Standard",   color: "#3b82f6" },
                    { scenario: "routine",   label: "🟢 Routine",    color: "#2ed573" },
                  ].map(({ scenario, label, color }) => (
                    <button
                      key={scenario}
                      onClick={() => runSimulation(scenario)}
                      disabled={simLoading}
                      style={{
                        padding: "8px 16px", background: `${color}18`,
                        border: `1px solid ${color}44`, borderRadius: "8px",
                        color, fontWeight: 700, fontSize: "12px", cursor: "pointer",
                        opacity: simLoading ? 0.5 : 1, transition: "opacity .15s",
                      }}
                    >
                      {simLoading ? "⏳ Running…" : label}
                    </button>
                  ))}
                </div>

                {simLoading && (
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#3a5a7a", fontSize: "13px" }}>
                    <div style={{ width: 18, height: 18, borderRadius: "50%", border: "2px solid #1a3050", borderTopColor: "#3b82f6", animation: "spin 0.7s linear infinite" }} />
                    Running full pipeline (Gemini + scoring + brief)…
                  </div>
                )}

                {simResult && !simLoading && (
                  <div style={{ background: simResult.ok ? "rgba(46,213,115,0.06)" : "rgba(255,71,87,0.06)", border: `1px solid ${simResult.ok ? "rgba(46,213,115,0.25)" : "rgba(255,71,87,0.25)"}`, borderRadius: "10px", padding: "14px 16px" }}>
                    {!simResult.ok ? (
                      <div style={{ color: "#ff6b7a", fontSize: "13px" }}>✗ {simResult.error || simResult.details}</div>
                    ) : (
                      <>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px", flexWrap: "wrap" }}>
                          <QBadge queue={simResult.queue} />
                          <span style={{ fontSize: "13px", color: "#2ed573", fontWeight: 700 }}>Score {simResult.score}/100</span>
                          <span style={{ fontSize: "12px", color: "#3a5a7a" }}>Slot #{simResult.queue_slot} · ~{simResult.estimated_wait_mins}m wait</span>
                        </div>

                        <div style={{ fontSize: "13px", color: "#c0d8f0", fontWeight: 600, marginBottom: "8px" }}>
                          "{simResult.brief?.chief_complaint}"
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginBottom: "10px" }}>
                          {Object.entries(simResult.steps || {}).map(([k, v]) => (
                            <div key={k} style={{ fontSize: "12px", color: v.startsWith("✅") ? "#2ed573" : v.startsWith("⚠") ? "#ffa502" : "#3a5a7a", fontFamily: "monospace" }}>
                              {v}
                            </div>
                          ))}
                        </div>

                        {simResult.score_breakdown?.length > 0 && (
                          <div style={{ fontFamily: "monospace", fontSize: "11px", background: "rgba(0,0,0,0.2)", borderRadius: "6px", padding: "8px 10px" }}>
                            {simResult.score_breakdown.map((line, i) => (
                              <div key={i} style={{ color: line.startsWith("+") ? "#6ee7b7" : "#2a4a6b" }}>{line}</div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* n8n integration panel */}
              <div style={{ background: "rgba(13,24,41,0.6)", border: "1px solid #0f1f35", borderRadius: "14px", padding: "18px 22px" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#2a4a6b", marginBottom: "14px" }}>
                  n8n Direct Tests
                </div>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button
                    onClick={triggerN8nEscalationCheck}
                    disabled={n8nStatus === "loading"}
                    style={{
                      padding: "9px 18px", background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.3)",
                      borderRadius: "8px", color: "#60a5fa", fontWeight: 700, fontSize: "13px", cursor: "pointer",
                      opacity: n8nStatus === "loading" ? 0.6 : 1,
                    }}
                  >
                    {n8nStatus === "loading" ? "⏳ Running…" : "▶ Run Escalation Check"}
                  </button>
                  <button
                    onClick={triggerN8nTestEmergency}
                    disabled={n8nStatus === "loading"}
                    style={{
                      padding: "9px 18px", background: "rgba(255,71,87,0.1)", border: "1px solid rgba(255,71,87,0.3)",
                      borderRadius: "8px", color: "#ff6b7a", fontWeight: 700, fontSize: "13px", cursor: "pointer",
                      opacity: n8nStatus === "loading" ? 0.6 : 1,
                    }}
                  >
                    🚨 Test Emergency Alert
                  </button>
                </div>
                {n8nStatus && n8nStatus !== "loading" && (
                  <div style={{
                    marginTop: "12px", padding: "10px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: 600,
                    background: n8nStatus === "ok" ? "rgba(46,213,115,0.1)" : "rgba(255,71,87,0.1)",
                    border: `1px solid ${n8nStatus === "ok" ? "rgba(46,213,115,0.3)" : "rgba(255,71,87,0.3)"}`,
                    color: n8nStatus === "ok" ? "#2ed573" : "#ff6b7a",
                  }}>
                    {n8nStatus === "ok" ? "✓ " : "✗ "}{n8nMsg}
                  </div>
                )}
              </div>

              {/* Quick queue summary table */}
              {displayQueue.length > 0 && (
                <div style={{ background: "rgba(13,24,41,0.6)", border: "1px solid #0f1f35", borderRadius: "14px", overflow: "hidden" }}>
                  <div style={{ padding: "14px 20px", borderBottom: "1px solid #0f1f35", fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1.2px", color: "#2a4a6b" }}>
                    Queue Overview
                  </div>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ background: "rgba(9,17,30,0.5)" }}>
                        {["Slot","Patient","Age","Queue","Score","Wait","Pushed Back","Status"].map((h) => (
                          <th key={h} style={{ padding: "8px 14px", textAlign: "left", fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.8px", color: "#1e3a5a", borderBottom: "1px solid #0f1f35" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[...displayQueue].sort((a, b) => (a.queue_slot || 99) - (b.queue_slot || 99)).map((v, i) => {
                        const c       = Q_COLOR[v.queue] || Q_COLOR.STANDARD;
                        const isEmerg = v.queue === "EMERGENCY";
                        return (
                          <tr
                            key={v.id}
                            onClick={() => setSelectedId(v.id)}
                            style={{
                              borderBottom: "1px solid #060d1a", cursor: "pointer",
                              background: isEmerg ? "rgba(255,71,87,0.05)" : i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)",
                              transition: "background .15s",
                            }}
                          >
                            <td style={{ padding: "10px 14px", fontWeight: 700, color: isEmerg ? "#ff4757" : "#1a3050", fontSize: "16px" }}>#{v.queue_slot}</td>
                            <td style={{ padding: "10px 14px", fontWeight: 600, fontSize: "13px", color: isEmerg ? "#ffccd0" : "#dde8f5" }}>
                              {v.patients?.name}
                              {v.escalated && <span style={{ marginLeft: "6px", fontSize: "9px", background: "rgba(255,165,2,0.2)", color: "#ffa502", borderRadius: "4px", padding: "1px 5px" }}>ESC</span>}
                            </td>
                            <td style={{ padding: "10px 14px", fontSize: "13px", color: "#3a5a7a" }}>{v.patients?.age}</td>
                            <td style={{ padding: "10px 14px" }}><QBadge queue={v.queue} /></td>
                            <td style={{ padding: "10px 14px", fontSize: "13px", color: isEmerg ? "#ff6b7a" : "#3a5a7a", fontVariantNumeric: "tabular-nums" }}>{v.score}</td>
                            <td style={{ padding: "10px 14px", fontSize: "13px", color: "#3a5a7a" }}>~{v.estimated_wait_mins}m</td>
                            <td style={{ padding: "10px 14px", fontSize: "13px", color: v.times_pushed_back > 0 ? "#ffa502" : "#2a4a6b" }}>
                              {v.times_pushed_back > 0 ? `${v.times_pushed_back}×` : "—"}
                              {v.protected && <span style={{ marginLeft: "5px", fontSize: "10px", color: "#2ed573" }}>🛡</span>}
                            </td>
                            <td style={{ padding: "10px 14px" }}>
                              {v.protected   && <span style={{ fontSize: "10px", color: "#2ed573", background: "rgba(46,213,115,0.1)", borderRadius: "4px", padding: "2px 6px", marginRight: "4px" }}>Protected</span>}
                              {v.escalated   && <span style={{ fontSize: "10px", color: "#ffa502", background: "rgba(255,165,2,0.1)",  borderRadius: "4px", padding: "2px 6px" }}>Escalated</span>}
                              {!v.protected && !v.escalated && <span style={{ fontSize: "12px", color: "#2a4a6b" }}>Active</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes spin          { to { transform: rotate(360deg); } }
        @keyframes emergencyPulse {
          0%,100% { box-shadow: 0 0 16px rgba(255,71,87,0.35); }
          50%      { box-shadow: 0 0 32px rgba(255,71,87,0.6); }
        }
        @keyframes blinkDot {
          0%,100% { opacity: 1; }
          50%      { opacity: 0.2; }
        }
        @keyframes slideUp {
          0%   { transform: translateY(6px); opacity: 0.6; }
          100% { transform: translateY(0);   opacity: 1;   }
        }
        @keyframes badgePop {
          0%   { transform: scale(0.6) translateY(-4px); opacity: 0; }
          70%  { transform: scale(1.1) translateY(0);    opacity: 1; }
          100% { transform: scale(1)   translateY(0);    opacity: 1; }
        }
        tbody tr:hover { background: rgba(59,130,246,0.06) !important; }
      `}</style>
    </div>
  );
}
