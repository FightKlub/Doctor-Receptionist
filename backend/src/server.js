const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { ElevenLabsClient } = require("@elevenlabs/elevenlabs-js");
const { supabase } = require("./lib/supabase");
const { scoreVisit }            = require("./services/scorer");
const { assignAndRebalance }    = require("./services/queueManager");
const { generatePreVisitBrief } = require("./services/briefGenerator");
const webhookRouter   = require("./routes/webhook");
const briefRouter     = require("./routes/brief");
const internalRouter  = require("./routes/internal");
const queueRouter     = require("./routes/queue");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const app = express();
const PORT = process.env.PORT || process.env.BACKEND_PORT || 5000;

app.use(cors());
app.use(express.json());

const gemini = process.env.GEMINI_API_KEY
  ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
  : null;

const elevenlabs = process.env.ELEVENLABS_API_KEY
  ? new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY })
  : null;

app.get("/", (req, res) => {
  res.json({ status: "Node API running ✅" });
});

// Returns a WebRTC conversation token pointing at the configured branch/version
app.get("/api/get-conv-token", async (req, res) => {
  const agentId  = process.env.ELEVENLABS_AGENT_ID  || process.env.ELEVENLABS_VOICE_ID;
  const branchId = process.env.ELEVENLABS_BRANCH_ID;
  const apiKey   = process.env.ELEVENLABS_API_KEY;
  if (!agentId || !apiKey) return res.status(500).json({ error: "ElevenLabs not configured" });

  try {
    let url = `https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=${agentId}`;
    if (branchId) url += `&branch_id=${branchId}`;
    const r = await fetch(url, { headers: { "xi-api-key": apiKey } });
    if (!r.ok) return res.status(r.status).json({ error: `ElevenLabs: ${await r.text()}` });
    const { token } = await r.json();
    if (!token) return res.status(500).json({ error: "No token returned from ElevenLabs" });
    return res.json({ conversationToken: token });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "hospital-triage-ai-backend",
    timestamp: new Date().toISOString(),
    integrations: {
      supabase: Boolean(supabase),
      gemini: Boolean(gemini),
      elevenlabs: Boolean(elevenlabs)
    }
  });
});

app.post("/api/create-visit", async (req, res) => {
  if (!supabase) {
    return res.status(500).json({ error: "Supabase is not configured" });
  }

  try {
    const { name, age, language = "English" } = req.body || {};

    if (!name || !age) {
      return res.status(400).json({ error: "name and age are required" });
    }

    const { data: patient, error: patientError } = await supabase
      .from("patients")
      .insert([{ name, age: parseInt(age, 10), language }])
      .select()
      .single();

    if (patientError) {
      throw patientError;
    }

    const { data: visit, error: visitError } = await supabase
      .from("visits")
      .insert([{ patient_id: patient.id, status: "in_progress" }])
      .select()
      .single();

    if (visitError) {
      throw visitError;
    }

    return res.json({ patient_id: patient.id, visit_id: visit.id });
  } catch (error) {
    return res.status(500).json({ error: "create_visit_failed", details: error.message });
  }
});

app.post("/api/link-conversation", async (req, res) => {
  if (!supabase) {
    return res.status(500).json({ error: "Supabase is not configured" });
  }

  try {
    const { visit_id: visitId, conversation_id: conversationId } = req.body || {};

    if (!visitId || !conversationId) {
      return res.status(400).json({ error: "visit_id and conversation_id are required" });
    }

    const { error } = await supabase
      .from("visits")
      .update({ elevenlabs_conv_id: conversationId })
      .eq("id", visitId);

    if (error) {
      throw error;
    }

    return res.json({ status: "linked", visit_id: visitId, conversation_id: conversationId });
  } catch (error) {
    return res.status(500).json({ error: "link_conversation_failed", details: error.message });
  }
});

app.post("/api/triage", async (req, res) => {
  try {
    const { patientId = null, age, symptoms, notes = "" } = req.body || {};

    if (!Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({ error: "symptoms must be a non-empty array" });
    }

    let summary;

    if (gemini) {
      const model = gemini.getGenerativeModel({ model: "gemini-2.5-flash" });
      const prompt = [
        "You are a hospital triage assistant.",
        "Return a concise JSON object with keys: urgency(LOW|MEDIUM|HIGH|CRITICAL), rationale, suggested_department, next_actions(array).",
        `Age: ${age ?? "unknown"}`,
        `Symptoms: ${symptoms.join(", ")}`,
        `Notes: ${notes}`
      ].join("\n");

      const result = await model.generateContent(prompt);
      summary = result.response.text();
    } else {
      summary = JSON.stringify({
        urgency: "MEDIUM",
        rationale: "Gemini API key missing; generated fallback triage response.",
        suggested_department: "General Medicine",
        next_actions: ["Collect vitals", "Assign nurse review"]
      });
    }

    const record = {
      patient_id: patientId,
      age: age ?? null,
      symptoms,
      notes,
      triage_result: summary,
      created_at: new Date().toISOString()
    };

    if (supabase) {
      const { error } = await supabase.from("triage_logs").insert(record);
      if (error) {
        return res.status(500).json({ error: "Failed to write triage log", details: error.message });
      }
    }

    return res.json({ ok: true, triage: summary, stored: Boolean(supabase) });
  } catch (error) {
    return res.status(500).json({ error: "triage_failed", details: error.message });
  }
});

app.post("/api/tts", async (req, res) => {
  try {
    const { text } = req.body || {};
    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "text is required" });
    }

    if (!elevenlabs) {
      return res.status(400).json({ error: "ElevenLabs is not configured" });
    }

    const voiceId = process.env.ELEVENLABS_VOICE_ID;
    if (!voiceId) {
      return res.status(400).json({ error: "ELEVENLABS_VOICE_ID is missing" });
    }

    const audio = await elevenlabs.textToSpeech.convert(voiceId, {
      text,
      modelId: "eleven_multilingual_v2",
      outputFormat: "mp3_44100_128"
    });

    const chunks = [];
    for await (const chunk of audio) {
      chunks.push(chunk);
    }

    const buffer = Buffer.concat(chunks);
    res.setHeader("Content-Type", "audio/mpeg");
    return res.send(buffer);
  } catch (error) {
    return res.status(500).json({ error: "tts_failed", details: error.message });
  }
});

app.post("/api/process-conversation", async (req, res) => {
  if (!supabase) return res.status(500).json({ error: "Supabase not configured" });

  try {
    const { visit_id: visitId, conversation_id: conversationId } = req.body || {};
    if (!visitId || !conversationId) {
      return res.status(400).json({ error: "visit_id and conversation_id are required" });
    }

    console.log(`\n🔄 process-conversation: ${conversationId}`);

    // ── Try to fetch transcript from ElevenLabs API ────────────────────────
    // If the API key doesn't have REST permissions (wsec_ key etc.) this will
    // fail with 401. We fall through to the Supabase-stored transcript in that
    // case, which was written by the ElevenLabs post-call webhook.
    let messages = null;

    if (elevenlabs) {
      try {
        let convData = null;
        for (let attempt = 0; attempt < 15; attempt++) {
          const result = await elevenlabs.conversationalAi.conversations.get(conversationId);
          convData = result.data ?? result;
          if (convData.status === "done" || convData.status === "failed") break;
          await new Promise((r) => setTimeout(r, 2000));
        }

        if (convData?.status === "done") {
          const raw = (convData.transcript || []).filter((t) => t.message);
          if (raw.length > 0) {
            messages = raw.map((t, i) => ({
              visit_id:    visitId,
              role:        t.role === "user" ? "patient" : "agent",
              message:     t.message,
              source:      "elevenlabs",
              turn_number: i + 1,
              created_at:  new Date().toISOString(),
            }));
            await supabase.from("conversation_messages").insert(messages);
            await supabase.from("visits").update({ elevenlabs_conv_id: conversationId }).eq("id", visitId);
            console.log(`✅ Transcript fetched from ElevenLabs API (${messages.length} turns)`);
          }
        }
      } catch (apiErr) {
        console.warn(`⚠ ElevenLabs API transcript fetch failed (${apiErr.message}) — falling back to Supabase`);
      }
    }

    // ── Fallback: read transcript already stored by the post-call webhook ──
    if (!messages) {
      // Poll Supabase for up to 30s in case the webhook hasn't fired yet
      for (let attempt = 0; attempt < 15; attempt++) {
        const { data: rows } = await supabase
          .from("conversation_messages")
          .select("role, message, turn_number")
          .eq("visit_id", visitId)
          .order("turn_number", { ascending: true });

        if (rows && rows.length > 0) {
          messages = rows;
          console.log(`✅ Transcript loaded from Supabase webhook store (${messages.length} turns)`);
          break;
        }
        await new Promise((r) => setTimeout(r, 2000));
      }
    }

    if (!messages || messages.length === 0) {
      console.warn(`⚠ No transcript available for ${conversationId} after polling`);
      return res.status(202).json({ status: "pending", message: "Transcript not yet available — webhook may still be processing" });
    }

    // Fetch patient metadata
    const { data: visitRow } = await supabase.from("visits").select("patient_id").eq("id", visitId).single();
    const { data: patient }  = visitRow
      ? await supabase.from("patients").select("age, name").eq("id", visitRow.patient_id).single()
      : { data: null };
    const patientMeta = { age: patient?.age || 30, name: patient?.name || "Patient" };

    // Run the scoring pipeline
    const scoreResult = await scoreVisit(messages, patientMeta);
    console.log(`📊 Score: ${scoreResult.score} → ${scoreResult.queue}`);

    const slotData = await assignAndRebalance(visitId, scoreResult);
    console.log(`🏥 Slot #${slotData.queue_slot}, ~${slotData.estimated_wait_mins}m wait`);

    const brief = await generatePreVisitBrief(messages, patientMeta, scoreResult);
    await supabase.from("visits")
      .update({ pre_visit_brief: brief, brief_generated_at: new Date().toISOString() })
      .eq("id", visitId);
    console.log(`📋 Brief: "${brief.chief_complaint}"`);

    // Trigger n8n emergency workflow if needed (non-blocking)
    if (scoreResult.queue === "EMERGENCY" && process.env.N8N_EMERGENCY_WEBHOOK_URL) {
      fetch(process.env.N8N_EMERGENCY_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visit_id:        visitId,
          patient_name:    patientMeta.name,
          score:           scoreResult.score,
          queue:           scoreResult.queue,
          chief_complaint: brief.chief_complaint,
          node_api_url:    process.env.NODE_API_SELF_URL || "http://localhost:3001",
        }),
      }).catch((e) => console.error("n8n trigger failed:", e.message));
    }

    console.log(`✅ process-conversation complete for ${patientMeta.name}\n`);

    return res.json({
      status:              "triaged",
      queue:               scoreResult.queue,
      queue_slot:          slotData.queue_slot,
      score:               scoreResult.score,
      estimated_wait_mins: slotData.estimated_wait_mins,
      score_breakdown:     scoreResult.breakdown || [],
      red_flags:           scoreResult.red_flags || [],
    });
  } catch (err) {
    console.error("❌ process-conversation error:", err.message);
    return res.status(500).json({ error: "processing_failed", details: err.message });
  }
});

// ── Gemini-powered voice conversation ─────────────────────────────────────────
// Single-turn: receive conversation so far, return next agent line + should_end flag.
app.post("/api/chat", async (req, res) => {
  if (!gemini) return res.status(500).json({ error: "Gemini not configured" });
  try {
    const { patient_name = "Patient", patient_age = 30, language = "English", messages = [] } = req.body || {};

    const patientTurns = messages.filter((m) => m.role === "patient").length;
    const isFinal      = patientTurns >= 5;

    const systemPrompt = [
      `You are "Aayaam", a warm and professional AI triage receptionist at Kumaraswamy Hospital, India.`,
      `Patient: ${patient_name}, Age: ${patient_age}. Preferred language: ${language}.`,
      ``,
      `MISSION: Conduct a gentle symptom intake interview so the medical team can prepare.`,
      ``,
      `RULES:`,
      `1. Ask exactly ONE question per response. Never combine two questions.`,
      `2. Keep every response to 1-2 short sentences maximum.`,
      `3. Be warm, calm, and reassuring. Use the patient's name occasionally.`,
      `4. Never diagnose. Never suggest medication. Only gather information.`,
      `5. Ask follow-up questions based on what the patient tells you.`,
      isFinal
        ? `6. This is your FINAL response — wrap up the conversation now.`
        : `6. After 5 patient responses, conclude the conversation.`,
      ``,
      `RED FLAG PROTOCOL — if the patient mentions severe chest pain with arm/jaw/back radiation,`,
      `sudden loss of consciousness, uncontrolled bleeding, severe difficulty breathing, sudden`,
      `"worst headache of their life", or stroke symptoms (face drooping, slurred speech, arm`,
      `weakness) → immediately say: "I'm alerting the medical team right now, please stay calm."`,
      `then conclude with the closing phrase.`,
      ``,
      `CLOSING PHRASE (use word-for-word when ending):`,
      `"Thank you ${patient_name}, I have everything I need. Please take a seat and our care team will be with you very shortly."`,
    ].join("\n");

    const model = gemini.getGenerativeModel({ model: "gemini-2.5-flash" });
    let agentResponse;

    if (messages.length === 0) {
      // First turn — generate greeting
      const result = await model.generateContent(
        `${systemPrompt}\n\nBegin now: greet ${patient_name} and ask what brings them in today.`
      );
      agentResponse = result.response.text().trim();
    } else {
      // Subsequent turns — give full conversation and ask for next agent line
      const conversationText = messages
        .map((m) => `${m.role === "patient" ? "Patient" : "Aayaam"}: ${m.message}`)
        .join("\n");
      const result = await model.generateContent(
        `${systemPrompt}\n\nConversation so far:\n${conversationText}\n\nAayaam:`
      );
      agentResponse = result.response.text()
        .trim()
        .replace(/^(Aayaam|Agent|Assistant)\s*:\s*/i, "")
        .trim();
    }

    const shouldEnd = isFinal
      || agentResponse.toLowerCase().includes("please take a seat")
      || agentResponse.toLowerCase().includes("i have everything i need")
      || agentResponse.toLowerCase().includes("i have all the information");

    console.log(`💬 Chat turn ${patientTurns + 1} → should_end=${shouldEnd}`);
    return res.json({ response: agentResponse, should_end: shouldEnd, turn_number: patientTurns });
  } catch (err) {
    console.error("❌ /api/chat error:", err.message);
    return res.status(500).json({ error: "chat_failed", details: err.message });
  }
});

// ── Finalize a Gemini-backed conversation ─────────────────────────────────────
// Frontend sends the full transcript; backend stores + runs the scoring pipeline.
app.post("/api/process-gemini-conversation", async (req, res) => {
  if (!supabase) return res.status(500).json({ error: "Supabase not configured" });
  try {
    const { visit_id: visitId, messages, patient_name } = req.body || {};
    if (!visitId || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "visit_id and messages are required" });
    }

    console.log(`\n🤖 Gemini conversation: ${messages.length} turns for visit ${visitId}`);

    // Store transcript
    const dbMessages = messages
      .filter((m) => m.message?.trim())
      .map((m, i) => ({
        visit_id:    visitId,
        role:        m.role === "patient" ? "patient" : "agent",
        message:     m.message,
        source:      "gemini",
        turn_number: i + 1,
        created_at:  new Date().toISOString(),
      }));
    if (dbMessages.length > 0) {
      const { error: insertErr } = await supabase.from("conversation_messages").insert(dbMessages);
      if (insertErr) console.warn("Transcript insert warn:", insertErr.message);
      else console.log(`✅ Stored ${dbMessages.length} transcript turns`);
    }

    // Patient metadata
    const { data: visitRow } = await supabase.from("visits").select("patient_id").eq("id", visitId).single();
    const { data: patient }  = visitRow
      ? await supabase.from("patients").select("age, name").eq("id", visitRow.patient_id).single()
      : { data: null };
    const patientMeta = { age: patient?.age || 30, name: patient?.name || patient_name || "Patient" };

    // Scoring pipeline
    const scoreResult = await scoreVisit(dbMessages, patientMeta);
    console.log(`📊 Score: ${scoreResult.score} → ${scoreResult.queue}`);

    const slotData = await assignAndRebalance(visitId, scoreResult);
    console.log(`🏥 Slot #${slotData.queue_slot}, ~${slotData.estimated_wait_mins}m wait`);

    const brief = await generatePreVisitBrief(dbMessages, patientMeta, scoreResult);
    await supabase.from("visits")
      .update({ pre_visit_brief: brief, brief_generated_at: new Date().toISOString() })
      .eq("id", visitId);
    console.log(`📋 Brief: "${brief.chief_complaint}"`);

    if (scoreResult.queue === "EMERGENCY" && process.env.N8N_EMERGENCY_WEBHOOK_URL) {
      fetch(process.env.N8N_EMERGENCY_WEBHOOK_URL, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visit_id:        visitId,
          patient_name:    patientMeta.name,
          score:           scoreResult.score,
          queue:           scoreResult.queue,
          chief_complaint: brief.chief_complaint,
          node_api_url:    process.env.NODE_API_SELF_URL || "http://localhost:3001",
        }),
      }).catch((e) => console.error("n8n trigger failed:", e.message));
    }

    console.log(`✅ Gemini conversation pipeline complete for ${patientMeta.name}\n`);
    return res.json({
      status:              "triaged",
      queue:               scoreResult.queue,
      queue_slot:          slotData.queue_slot,
      score:               scoreResult.score,
      estimated_wait_mins: slotData.estimated_wait_mins,
      score_breakdown:     scoreResult.breakdown || [],
      red_flags:           scoreResult.red_flags || [],
    });
  } catch (err) {
    console.error("❌ process-gemini-conversation error:", err.message, err.stack?.split("\n")[1] || "");
    return res.status(500).json({ error: "pipeline_failed", details: err.message });
  }
});

app.use("/webhook",  webhookRouter);
app.use("/brief",    briefRouter);
app.use("/internal", internalRouter);
app.use("/queue",    queueRouter);

app.listen(PORT, () => {
  console.log(`🚀 Node API running on port ${PORT}`);
});
