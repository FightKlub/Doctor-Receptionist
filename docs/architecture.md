# Hospital Triage AI - Architecture

## Stack
- Frontend: Next.js (JavaScript) + Tailwind CSS
- Backend: Node.js + Express
- Database/Auth: Supabase
- Automation: n8n
- Voice: ElevenLabs
- LLM: Gemini

## Data Flow
1. User submits patient symptoms from frontend.
2. Frontend sends payload to backend `/api/triage`.
3. Backend asks Gemini for triage summary.
4. Backend stores triage logs in Supabase (`triage_logs` table).
5. Optional n8n workflow consumes webhook events and triggers alerts.
6. Backend can generate voice output using ElevenLabs `/api/tts`.
