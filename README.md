# Hospital Triage AI

The Dropout Prevention Agent is an autonomous hospital check-in assistant for outpatient clinics. A patient arrives, describes symptoms, and the agent asks intelligent follow-up questions, builds an urgency score, explains its reasoning, slots the patient into the right queue, and hands the doctor a pre-visit brief without requiring a human administrator.

When the queue changes, the system re-prioritises automatically.

## Flow

```mermaid
flowchart LR
   A[Patient opens kiosk] --> B[Profile captured: name, age, language]
   B --> C[Voice or text symptom intake begins]
   C --> D[Agent asks smart follow-up questions]
   D --> E[Each turn is stored in Supabase]
   E --> F[Conversation ends and transcript is processed]
   F --> G[Urgency score and reasoning are generated]
   G --> H[Patient is placed into EMERGENCY, PRIORITY, STANDARD, or ROUTINE queue]
   H --> I[Doctor brief is prepared]
   I --> J[Dashboard updates in real time]
   J --> K[Queue shifts trigger re-prioritisation]
```

## What the Project Does

- Captures patient identity and symptom context at hospital check-in.
- Runs a voice-first triage conversation with ElevenLabs.
- Stores visit data, transcripts, queue state, and summaries in Supabase.
- Uses Gemini-driven reasoning to support urgency scoring and explanations.
- Produces a concise doctor brief before the patient reaches the clinician.
- Keeps the queue live so priority can change as new information arrives.

## Why It Matters

- Patients do not need to wait for an administrator to begin triage.
- The system reduces intake friction for busy outpatient clinics.
- The reasoning is visible, so the urgency result is easier to trust.
- The doctor receives a pre-visit brief instead of raw conversation noise.

## Project Layout

```text
hospital-triage-ai/
├── backend/        Express API, webhook handlers, Supabase client
├── database/       Supabase SQL schema
├── docs/           Project documentation
├── frontend/       Next.js patient UI
├── workflows/      n8n workflow exports
└── .env            Shared local environment variables
```

## What You Need

- Node.js 20 or newer
- npm 10 or newer
- A Supabase project
- A Gemini API key
- An ElevenLabs account and Agent ID
- n8n if you plan to import or extend workflows

## Local Setup

1. Install dependencies for the frontend:
   ```bash
   cd frontend
   npm install
   ```

2. Install dependencies for the backend:
   ```bash
   cd ../backend
   npm install
   ```

3. Keep your secrets in the root `.env` file. The project expects variables such as:
   - `NEXT_PUBLIC_API_URL`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_ELEVENLABS_AGENT_ID`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_KEY` or `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `ELEVENLABS_API_KEY`
   - `ELEVENLABS_VOICE_ID`

## Run It

Start the backend first:

```bash
cd backend
npm start
```

Then open a second terminal and start the frontend:

```bash
cd frontend
npm run dev
```

By default, the backend runs on `http://localhost:3001` and the frontend runs on `http://localhost:3000`.

## Patient Journey

1. The patient opens the kiosk and enters name, age, and language.
2. The assistant starts a guided symptom conversation.
3. Each answer is saved so the session is auditable and recoverable.
4. The backend processes the transcript into urgency, queue placement, and explanation.
5. The doctor sees a short brief before the patient is seen.

## Main Endpoints

- `GET /`
- `GET /api/health`
- `POST /api/create-visit`
- `POST /api/link-conversation`
- `POST /api/triage`
- `POST /api/tts`
- `POST /webhook/elevenlabs-postcall`

## Database

The core schema keeps the system grounded in four concepts: patients, visits, conversation messages, and summaries. That structure lets the queue and brief update without losing the original conversation history.

Run [database/schema.sql](database/schema.sql) in the Supabase SQL editor before testing the flow.

## n8n Workflows

Import or adapt the workflow exports in [workflows](workflows) if you want webhook-driven automations.

## Quick Verification

1. Backend health check returns `Node API running ✅`.
2. Frontend kiosk opens from the home page.
3. A visit creates a record in Supabase.
4. A transcript webhook stores the call history.

## Notes

- Do not commit `.env` or other local secrets.
- If you use ngrok for ElevenLabs webhooks, update the webhook URL after each new tunnel URL.
