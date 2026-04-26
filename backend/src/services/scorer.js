const { getGeminiRiskAssessment } = require("./geminiRisk");

// ── Single-symptom keyword rules ─────────────────────────────────────────────
const SYMPTOM_MAP = {
  chest_pain: {
    keywords: ["chest pain", "chest tightness", "chest pressure", "heart pain", "pain in my chest"],
    points: 40, label: "Chest Pain",
  },
  breathlessness: {
    keywords: ["can't breathe", "cannot breathe", "shortness of breath", "breathless", "difficulty breathing", "hard to breathe"],
    points: 35, label: "Breathlessness",
  },
  severe_bleeding: {
    keywords: ["bleeding heavily", "heavy bleeding", "blood loss", "bleeding a lot", "won't stop bleeding"],
    points: 50, label: "Severe Bleeding",
  },
  stroke_symptoms: {
    keywords: ["face drooping", "arm weakness", "can't speak", "sudden numbness", "suddenly confused", "vision loss"],
    points: 45, label: "Stroke Symptoms",
  },
  severe_headache: {
    keywords: ["worst headache", "severe headache", "sudden headache", "thunder headache", "head is splitting"],
    points: 30, label: "Severe Headache",
  },
  high_fever: {
    keywords: ["high fever", "fever for days", "fever above", "burning up", "very high temperature"],
    points: 20, label: "High Fever",
  },
  dizziness: {
    keywords: ["dizzy", "dizziness", "lightheaded", "spinning", "vertigo", "feeling faint"],
    points: 15, label: "Dizziness",
  },
  abdominal_pain: {
    keywords: ["stomach pain", "abdominal pain", "belly pain", "stomach ache", "abdomen hurts"],
    points: 15, label: "Abdominal Pain",
  },
  vomiting: {
    keywords: ["vomiting", "throwing up", "can't keep food down", "been sick"],
    points: 10, label: "Vomiting",
  },
  mild_fever: {
    keywords: ["mild fever", "slight fever", "a little warm", "low grade fever"],
    points: 8, label: "Mild Fever",
  },
  mild_pain: {
    keywords: ["mild pain", "slight pain", "little pain", "aching", "sore"],
    points: 6, label: "Mild Pain",
  },
};

// ── Combination bonuses ───────────────────────────────────────────────────────
const COMBINATION_BONUSES = [
  { symptoms: ["chest_pain", "breathlessness"], bonus: 30, label: "Chest Pain + Breathlessness" },
  { symptoms: ["chest_pain", "dizziness"],      bonus: 25, label: "Chest Pain + Dizziness" },
  { symptoms: ["chest_pain", "vomiting"],       bonus: 20, label: "Chest Pain + Vomiting" },
  { symptoms: ["high_fever", "severe_headache"], bonus: 20, label: "Fever + Severe Headache" },
  { symptoms: ["breathlessness", "dizziness"],  bonus: 15, label: "Breathlessness + Dizziness" },
  { symptoms: ["abdominal_pain", "vomiting"],   bonus: 10, label: "Abdominal Pain + Vomiting" },
];

// ── Queue band thresholds ─────────────────────────────────────────────────────
function scoreToQueue(score) {
  if (score >= 80) return "EMERGENCY";
  if (score >= 50) return "PRIORITY";
  if (score >= 20) return "STANDARD";
  return "ROUTINE";
}

// ── Main scoring function ─────────────────────────────────────────────────────
async function scoreVisit(transcript, patientMeta) {
  const fullText = transcript.map((t) => t.message).join(" ").toLowerCase();
  let score = 0;
  const breakdown = [];
  const detectedSymptoms = [];

  // 1. Single symptom points
  for (const [key, data] of Object.entries(SYMPTOM_MAP)) {
    if (data.keywords.some((kw) => fullText.includes(kw))) {
      score += data.points;
      breakdown.push(`+${data.points} ${data.label}`);
      detectedSymptoms.push(key);
    }
  }

  // 2. Combination bonuses
  for (const combo of COMBINATION_BONUSES) {
    if (combo.symptoms.every((s) => detectedSymptoms.includes(s))) {
      score += combo.bonus;
      breakdown.push(`+${combo.bonus} Combo: ${combo.label}`);
    }
  }

  // 3. Demographic modifiers
  const age = parseInt(patientMeta.age, 10);
  if (age > 65) { score += 15; breakdown.push("+15 Age >65 (higher risk)"); }
  if (age < 5)  { score += 15; breakdown.push("+15 Child <5 (higher risk)"); }

  // 4. Gemini structured risk (+5 / +15 / +25)
  const gemini = await getGeminiRiskAssessment(transcript, patientMeta);
  const riskPoints = { high: 25, medium: 15, low: 5 }[gemini.risk_level] ?? 5;
  score += riskPoints;
  breakdown.push(`+${riskPoints} AI Risk: ${gemini.risk_level} — "${gemini.clinical_reasoning}"`);

  // 5. Cap and classify
  score = Math.min(score, 100);
  const queue = scoreToQueue(score);

  console.log(`📊 Score: ${score} → ${queue} | Symptoms: ${detectedSymptoms.join(", ") || "none"}`);

  return {
    score,
    queue,
    breakdown,
    symptoms: detectedSymptoms,
    red_flags: gemini.red_flags || [],
    clinical_reasoning: gemini.clinical_reasoning,
  };
}

module.exports = { scoreVisit };
