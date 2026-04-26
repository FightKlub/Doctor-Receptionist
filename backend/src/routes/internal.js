const express = require("express");
const router  = express.Router();
const { supabase }                       = require("../lib/supabase");
const { rebalanceQueue, assignAndRebalance } = require("../services/queueManager");
const { scoreVisit }                     = require("../services/scorer");
const { generatePreVisitBrief }          = require("../services/briefGenerator");

/**
 * POST /internal/alert
 * Called by n8n when an EMERGENCY patient is detected.
 * Saves the alert to Supabase → triggers Realtime on the doctor dashboard.
 */
router.post("/alert", async (req, res) => {
  const { visit_id, patient_name, score, queue, chief_complaint } = req.body;

  if (!patient_name) {
    return res.status(400).json({ error: "patient_name is required" });
  }

  // visit_id is optional — test/simulation alerts may not have a real visit in DB.
  // Pass null rather than a non-existent UUID to avoid FK violation.
  const safeVisitId = visit_id && /^[0-9a-f-]{36}$/i.test(visit_id) ? visit_id : null;

  const { data, error } = await supabase
    .from("alerts")
    .insert({
      visit_id: safeVisitId,
      patient_name,
      score:           score || 0,
      queue:           queue || "EMERGENCY",
      chief_complaint: chief_complaint || "Not provided",
      alert_type:      "EMERGENCY",
      acknowledged:    false,
    })
    .select()
    .single();

  if (error) {
    console.error("Alert save error:", error.message);
    return res.status(500).json({ error: error.message });
  }

  console.log(`🚨 EMERGENCY alert saved for ${patient_name} (score ${score})`);
  res.json({ status: "alert_saved", alert: data });
});

/**
 * GET /internal/alerts
 * Returns all unacknowledged EMERGENCY alerts.
 */
router.get("/alerts", async (req, res) => {
  const { data, error } = await supabase
    .from("alerts")
    .select("*")
    .eq("acknowledged", false)
    .order("created_at", { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  res.json(data || []);
});

/**
 * PATCH /internal/:alertId/acknowledge
 * Doctor clicks "Acknowledge" — marks it as seen.
 */
router.patch("/:alertId/acknowledge", async (req, res) => {
  const { alertId } = req.params;
  const { error } = await supabase
    .from("alerts")
    .update({ acknowledged: true })
    .eq("id", alertId);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ status: "acknowledged" });
});

// ── Escalation rules (from simulation report) ────────────────────────────────
// ROUTINE → STANDARD at 45m, STANDARD → PRIORITY at 30m, PRIORITY → EMERGENCY at 15m
// Override per-tier with ESCALATE_*_MIN env vars (set to 2 for demo).
const ESCALATION_RULES = [
  { from: "ROUTINE",   to: "STANDARD",  waitMinutes: parseInt(process.env.ESCALATE_ROUTINE_MIN)   || 45 },
  { from: "STANDARD",  to: "PRIORITY",  waitMinutes: parseInt(process.env.ESCALATE_STANDARD_MIN)  || 30 },
  { from: "PRIORITY",  to: "EMERGENCY", waitMinutes: parseInt(process.env.ESCALATE_PRIORITY_MIN)  || 15 },
];

/**
 * GET /internal/check-escalations
 * Called by n8n schedule every 2 minutes.
 * Checks every triaged visit — if waiting too long, escalates and rebalances.
 */
router.get("/check-escalations", async (req, res) => {
  const now      = new Date();
  const escalated = [];

  for (const rule of ESCALATION_RULES) {
    const { data: stale, error: staleErr } = await supabase
      .from("visits")
      .select("id, queue, triaged_at, patients ( name )")
      .eq("status", "triaged")
      .eq("queue", rule.from)
      .neq("escalated", true);  // catches false AND null

    if (staleErr) {
      console.error(`Escalation query failed (${rule.from}):`, staleErr.message);
      continue;
    }

    for (const visit of (stale || [])) {
      const waitedMin = (now - new Date(visit.triaged_at)) / 60000;

      if (waitedMin >= rule.waitMinutes) {
        await supabase
          .from("visits")
          .update({
            queue:          rule.to,
            escalated:      true,
            ever_escalated: true,
            escalated_from: rule.from,
            escalated_at:   now.toISOString(),
          })
          .eq("id", visit.id);

        escalated.push({
          visitId: visit.id,
          name:    visit.patients?.name,
          from:    rule.from,
          to:      rule.to,
          waited:  Math.round(waitedMin),
        });

        console.log(`⬆ Escalated ${visit.patients?.name}: ${rule.from} → ${rule.to} (waited ${Math.round(waitedMin)}m)`);

        if (rule.to === "EMERGENCY" && process.env.N8N_EMERGENCY_WEBHOOK_URL) {
          fetch(process.env.N8N_EMERGENCY_WEBHOOK_URL, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify({
              visit_id:        visit.id,
              patient_name:    visit.patients?.name || "Unknown",
              score:           0,
              queue:           "EMERGENCY",
              chief_complaint: "Auto-escalated due to extended wait time",
              node_api_url:    process.env.NODE_API_SELF_URL || "http://localhost:3001",
            }),
          }).catch((e) => console.error("Escalation n8n trigger failed:", e.message));
        }
      }
    }
  }

  if (escalated.length > 0) {
    await rebalanceQueue();
    console.log(`🔄 Queue rebalanced after ${escalated.length} escalation(s)`);
  }

  res.json({
    escalated,
    checked:    ESCALATION_RULES.map((r) => r.from),
    checked_at: now.toISOString(),
    message:    escalated.length > 0
      ? `${escalated.length} patient(s) escalated`
      : "No escalations needed",
  });
});

// ── Simulation endpoint ────────────────────────────────────────────────────────
// POST /internal/simulate
// Runs the full scoring + brief + n8n pipeline with a mock conversation.
// Use the "scenario" param to pick a preset, or pass custom "messages" array.

const SIMULATION_SCENARIOS = {
  emergency: {
    patientMeta: { name: "Sim Patient", age: 68 },
    messages: [
      { role: "agent",   message: "Hello! I'm your hospital check-in assistant. What is your main concern today?" },
      { role: "patient", message: "I have severe chest pain radiating to my left arm, and I can't breathe properly. It started 20 minutes ago." },
      { role: "agent",   message: "I understand. On a scale of 1 to 10, how severe is your chest pain?" },
      { role: "patient", message: "It's a 9. I'm also feeling very dizzy and nauseated. I've never felt like this before." },
      { role: "agent",   message: "Have you had any heart problems before, or are you taking any medications?" },
      { role: "patient", message: "Yes, I have high blood pressure and I'm 68 years old. I take amlodipine. This pain is the worst headache and chest pain I've ever had." },
    ],
  },
  priority: {
    patientMeta: { name: "Sim Patient", age: 45 },
    messages: [
      { role: "agent",   message: "Hello! What brings you in today?" },
      { role: "patient", message: "I have severe abdominal pain and I've been vomiting for the last 4 hours." },
      { role: "agent",   message: "Where exactly is the pain located?" },
      { role: "patient", message: "It's in my lower right abdomen and it's getting worse. I'm finding it hard to walk." },
      { role: "agent",   message: "Do you have any fever or have you noticed any blood?" },
      { role: "patient", message: "I do have a high fever, around 38.5 degrees. No blood but I feel very weak." },
    ],
  },
  standard: {
    patientMeta: { name: "Sim Patient", age: 32 },
    messages: [
      { role: "agent",   message: "Hello! What brings you in today?" },
      { role: "patient", message: "I have a bad headache and mild fever since this morning." },
      { role: "agent",   message: "How severe is your headache on a scale of 1 to 10?" },
      { role: "patient", message: "About a 5. I'm also feeling dizzy and a bit nauseous." },
      { role: "agent",   message: "Have you taken any medication for it?" },
      { role: "patient", message: "Yes, I took paracetamol but it's not helping much." },
    ],
  },
  routine: {
    patientMeta: { name: "Sim Patient", age: 25 },
    messages: [
      { role: "agent",   message: "Hello! What brings you in today?" },
      { role: "patient", message: "I have a mild sore throat and slight fever since yesterday." },
      { role: "agent",   message: "How severe are your symptoms?" },
      { role: "patient", message: "Not too bad, just a bit uncomfortable. I have mild pain when swallowing." },
      { role: "agent",   message: "Have you had any other symptoms?" },
      { role: "patient", message: "No, I'm otherwise fine. I just wanted to get checked." },
    ],
  },
};

router.post("/simulate", async (req, res) => {
  const scenario    = req.body.scenario || "emergency";
  const customMsgs  = Array.isArray(req.body.messages) ? req.body.messages : null;
  const customMeta  = req.body.patientMeta || null;

  const preset      = SIMULATION_SCENARIOS[scenario] || SIMULATION_SCENARIOS.emergency;
  const messages    = customMsgs || preset.messages.map((m, i) => ({
    ...m, visit_id: "sim", turn_number: i + 1, source: "simulation",
    created_at: new Date().toISOString(),
  }));
  const patientMeta = customMeta  || preset.patientMeta;

  console.log(`\n🧪 Simulation: scenario="${scenario}", patient="${patientMeta.name}", age=${patientMeta.age}`);

  try {
    // ── 1. Score the conversation ─────────────────────────────────────────
    const scoreResult = await scoreVisit(messages, patientMeta);
    console.log(`📊 Score: ${scoreResult.score} → ${scoreResult.queue}`);

    // ── 2. Persist to DB (create real visit for full pipeline test) ───────
    let visitId  = null;
    let slotData = { queue_slot: 1, estimated_wait_mins: 8 };

    if (supabase) {
      const { data: patient } = await supabase
        .from("patients")
        .insert([{ name: `[SIM] ${patientMeta.name}`, age: patientMeta.age, language: "English" }])
        .select().single();

      if (patient) {
        const { data: visit } = await supabase
          .from("visits")
          .insert([{ patient_id: patient.id, status: "in_progress" }])
          .select().single();

        if (visit) {
          visitId = visit.id;
          const msgsWithVisit = messages.map((m) => ({ ...m, visit_id: visitId }));
          await supabase.from("conversation_messages").insert(msgsWithVisit);

          slotData = await assignAndRebalance(visitId, scoreResult);
          console.log(`🏥 Slot #${slotData.queue_slot}, ~${slotData.estimated_wait_mins}m wait`);
        }
      }
    }

    // ── 3. Generate pre-visit brief ────────────────────────────────────────
    const brief = await generatePreVisitBrief(messages, patientMeta, scoreResult);
    console.log(`📋 Brief: "${brief.chief_complaint}"`);

    if (visitId && supabase) {
      await supabase.from("visits")
        .update({ pre_visit_brief: brief, brief_generated_at: new Date().toISOString() })
        .eq("id", visitId);
    }

    // ── 4. n8n emergency trigger ───────────────────────────────────────────
    let n8nTriggered = false;
    if (scoreResult.queue === "EMERGENCY" && process.env.N8N_EMERGENCY_WEBHOOK_URL) {
      try {
        const r = await fetch(process.env.N8N_EMERGENCY_WEBHOOK_URL, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visit_id:        visitId || null,
            patient_name:    patientMeta.name,
            score:           scoreResult.score,
            queue:           scoreResult.queue,
            chief_complaint: brief.chief_complaint,
            node_api_url:    process.env.NODE_API_SELF_URL || "http://localhost:3001",
          }),
        });
        n8nTriggered = r.ok;
        console.log(r.ok ? "🚀 n8n triggered" : `⚠ n8n returned ${r.status}`);
      } catch (e) {
        console.error("n8n simulation trigger failed:", e.message);
      }
    }

    console.log(`✅ Simulation complete\n`);

    return res.json({
      ok:                  true,
      scenario,
      visit_id:            visitId,
      score:               scoreResult.score,
      queue:               scoreResult.queue,
      queue_slot:          slotData.queue_slot,
      estimated_wait_mins: slotData.estimated_wait_mins,
      score_breakdown:     scoreResult.breakdown,
      red_flags:           scoreResult.red_flags,
      clinical_reasoning:  scoreResult.clinical_reasoning,
      brief,
      n8n_triggered:       n8nTriggered,
      steps: {
        scoring:  "✅ Gemini risk assessment + keyword rules",
        db:       visitId ? `✅ Visit created (${visitId})` : "⚠ Supabase not configured",
        brief:    `✅ "${brief.chief_complaint}"`,
        n8n:      scoreResult.queue === "EMERGENCY"
                    ? (n8nTriggered ? "✅ Triggered" : "⚠ Webhook unreachable (n8n may be offline)")
                    : `ℹ Skipped (queue=${scoreResult.queue}, only fires for EMERGENCY)`,
      },
    });
  } catch (err) {
    console.error("❌ Simulation error:", err.message);
    return res.status(500).json({ error: "simulation_failed", details: err.message });
  }
});

module.exports = router;
