# Hospital Triage AI

An AI-powered hospital check-in system that moves patients from intake to triage with a voice-first experience, Supabase persistence, Gemini reasoning, and ElevenLabs conversation handling.

## Flow

```mermaid
flowchart LR
  A[Patient opens kiosk] --> B[Enter name, age, language]
  B --> C[Create visit in Express API]
  C --> D[Start ElevenLabs voice session]
  D --> E[Collect symptoms by voice or text]
  E --> F[Webhook saves transcript to Supabase]
  F --> G[Gemini triage logic scores the case]
  G --> H[Queue status updates for the care team]
  H --> I[Doctor sees summary and priority]
```

## Why This Stands Out

- Voice-first intake that feels fast, calm, and modern.
- Queue-aware triage routing instead of a generic form flow.
- Supabase-backed persistence for visits, transcripts, and summaries.
- A clean patient-facing UI with a clear hospital workflow.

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

## Main Endpoints

- `GET /`
- `GET /api/health`
- `POST /api/create-visit`
- `POST /api/link-conversation`
- `POST /api/triage`
- `POST /api/tts`
- `POST /webhook/elevenlabs-postcall`

## Database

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
