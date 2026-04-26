const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function getGeminiRiskAssessment(transcript, patientMeta) {
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const transcriptText = transcript
    .map((t) => `${t.role === "patient" ? "Patient" : "Agent"}: ${t.message}`)
    .join("\n");

  const prompt = `You are a clinical triage assistant. Assess the urgency of this patient intake.

Patient Age: ${patientMeta.age}

Conversation:
${transcriptText}

Respond ONLY with valid JSON. No extra text before or after.

{
  "risk_level": "high" or "medium" or "low",
  "confidence": number between 0 and 1,
  "red_flags": ["list", "of", "concerning", "symptoms"],
  "clinical_reasoning": "one concise sentence explaining your assessment"
}`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found in Gemini response");

    return JSON.parse(jsonMatch[0]);
  } catch (err) {
    console.error("Gemini risk assessment error:", err.message);
    return {
      risk_level: "medium",
      confidence: 0.5,
      red_flags: [],
      clinical_reasoning: "AI assessment unavailable, rules-based score applied",
    };
  }
}

module.exports = { getGeminiRiskAssessment };
