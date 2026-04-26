const express              = require("express");
const router               = express.Router();
const { supabase }         = require("../lib/supabase");
const { scoreVisit }       = require("../services/scorer");
const { assignAndRebalance } = require("../services/queueManager");
const { generatePreVisitBrief } = require("../services/briefGenerator");

const N8N_EMERGENCY_WEBHOOK = process.env.N8N_EMERGENCY_WEBHOOK_URL;

async function triggerN8nEmergency(payload) {
  if (!N8N_EMERGENCY_WEBHOOK) {
    console.warn("⚠ N8N_EMERGENCY_WEBHOOK_URL not set — skipping n8n trigger");
    return;
  }
  try {
    await fetch(N8N_EMERGENCY_WEBHOOK, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(payload),
    });
    console.log("🚀 n8n emergency workflow triggered");
  } catch (err) {
    console.error("n8n trigger failed (non-fatal):", err.message);
  }
}

router.post("/elevenlabs-postcall", async (req, res) => {
  res.json({ status: "received" });

  try {
    if (!supabase) {
      console.error("❌ Supabase not configured");
      return;
    }

    // ── Parse payload — handle both {data:{...}} and flat {conversation_id,...} ──
    const raw  = req.body || {};
    const data = raw.data && raw.data.conversation_id ? raw.data : raw;

    const conversationId = data.conversation_id || data.conversationId;
    const transcript     = Array.isArray(data.transcript) ? data.transcript : null;

    if (!conversationId) {
      console.error("❌ Webhook missing conversation_id. Body keys:", Object.keys(raw));
      return;
    }
    if (!transcript || transcript.length === 0) {
      console.error("❌ Webhook has no transcript for:", conversationId);
      return;
    }

    console.log(`\n📞 Post-call webhook: ${conversationId}`);

    // ── PHASE 1: Find visit linked to this conversation ───────────────────────
    let visit = null;

    const { data: v1, error: v1err } = await supabase
      .from("visits")
      .select("id, patient_id")
      .eq("elevenlabs_conv_id", conversationId)
      .single();

    if (v1 && !v1err) {
      visit = v1;
    } else {
      // Fallback: most recent in_progress visit (handles link-conversation failures)
      console.warn("⚠ No visit matched conv_id — using most recent in_progress visit");
      const { data: v2 } = await supabase
        .from("visits")
        .select("id, patient_id")
        .eq("status", "in_progress")
        .order("started_at", { ascending: false })
        .limit(1)
        .single();

      if (v2) {
        visit = v2;
        // Retroactively link so future lookups work
        await supabase.from("visits").update({ elevenlabs_conv_id: conversationId }).eq("id", v2.id);
      }
    }

    if (!visit) {
      console.error("❌ No visit found for conversation:", conversationId);
      return;
    }

    // ── PHASE 1: Save transcript turns ───────────────────────────────────────
    const messages = transcript
      .filter((turn) => turn && (turn.message || turn.text || turn.content))
      .map((turn, i) => ({
        visit_id:    visit.id,
        role:        turn.role === "user" ? "patient" : "agent",
        message:     turn.message || turn.text || turn.content,
        source:      "elevenlabs",
        turn_number: i + 1,
        created_at:  new Date().toISOString(),
      }));

    if (messages.length === 0) {
      console.error("❌ All transcript turns had no message content");
      return;
    }

    const { error: insertErr } = await supabase.from("conversation_messages").insert(messages);
    if (insertErr) throw insertErr;
    console.log(`✅ Saved ${messages.length} transcript turns for visit ${visit.id}`);

    // ── PHASE 1: Get patient metadata ─────────────────────────────────────────
    const { data: patient } = await supabase
      .from("patients")
      .select("age, name")
      .eq("id", visit.patient_id)
      .single();
    const patientMeta = { age: patient?.age || 30, name: patient?.name || "Patient" };

    // ── PHASE 2: Score the visit ──────────────────────────────────────────────
    const scoreResult = await scoreVisit(messages, patientMeta);
    console.log(`📊 Score: ${scoreResult.score} → ${scoreResult.queue}`);

    // ── PHASE 2: Assign queue slot + rebalance ────────────────────────────────
    const slotData = await assignAndRebalance(visit.id, scoreResult);
    console.log(`🏥 Slot #${slotData.queue_slot}, ~${slotData.estimated_wait_mins}m wait`);

    // ── PHASE 3: Generate pre-visit brief ─────────────────────────────────────
    const brief = await generatePreVisitBrief(messages, patientMeta, scoreResult);
    await supabase
      .from("visits")
      .update({ pre_visit_brief: brief, brief_generated_at: new Date().toISOString() })
      .eq("id", visit.id);
    console.log(`📋 Brief saved: "${brief.chief_complaint}"`);

    // ── PHASE 4: Emergency n8n trigger ────────────────────────────────────────
    if (scoreResult.queue === "EMERGENCY") {
      await triggerN8nEmergency({
        visit_id:        visit.id,
        patient_name:    patientMeta.name,
        score:           scoreResult.score,
        queue:           scoreResult.queue,
        chief_complaint: brief.chief_complaint,
        node_api_url:    process.env.NODE_API_SELF_URL || "http://localhost:3001",
      });
    }

    console.log(`✅ Pipeline complete for ${patientMeta.name}\n`);

  } catch (err) {
    console.error("❌ Webhook processing error:", err.message, err.stack?.split("\n")[1] || "");
  }
});

module.exports = router;
