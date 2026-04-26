const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function generatePreVisitBrief(transcript, patientMeta, scoreResult) {
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const transcriptText = transcript
    .map((t) => `${t.role === "patient" ? "Patient" : "Triage Agent"}: ${t.message}`)
    .join("\n");

  const prompt = `You are a clinical documentation assistant. Generate a concise pre-visit brief for the attending physician based on this patient intake conversation.

Patient Age: ${patientMeta.age}
Urgency Score: ${scoreResult.score}/100
Queue Category: ${scoreResult.queue}
Detected Symptom Keywords: ${(scoreResult.symptoms || []).join(", ") || "none detected by rules"}
AI-Identified Red Flags: ${(scoreResult.red_flags || []).join(", ") || "none"}

Conversation Transcript:
${transcriptText}

Respond ONLY with valid JSON. No markdown fences, no extra text before or after.

{
  "chief_complaint": "one sentence in plain language — primary reason for visit",
  "symptom_timeline": "one or two sentences — when symptoms started, progression",
  "key_risk_factors": ["list of 2-4 clinically relevant risk factors from the conversation"],
  "vital_concerns": ["list of 1-3 immediate concerns the doctor should address first"],
  "suggested_questions": [
    "Specific question 1 the doctor should ask",
    "Specific question 2",
    "Specific question 3"
  ],
  "preliminary_assessment": "2-3 sentence clinical summary for the doctor — objective tone, no diagnosis"
}`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON block in Gemini response");

    const brief = JSON.parse(jsonMatch[0]);
    console.log(`📋 Brief generated: "${brief.chief_complaint}"`);
    return brief;

  } catch (err) {
    console.error("Brief generation failed:", err.message);
    return {
      chief_complaint: "Unable to auto-generate — review transcript directly",
      symptom_timeline: "Review full transcript for timeline details",
      key_risk_factors: scoreResult.symptoms || [],
      vital_concerns: scoreResult.red_flags || [],
      suggested_questions: [
        "Can you describe your main symptom in your own words?",
        "When exactly did this start?",
        "Have you taken any medication for this?"
      ],
      preliminary_assessment: `Patient presents with urgency score ${scoreResult.score}/100 (${scoreResult.queue}). See transcript for full context.`
    };
  }
}

module.exports = { generatePreVisitBrief };
