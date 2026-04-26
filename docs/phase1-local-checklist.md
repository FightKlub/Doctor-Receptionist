# Phase 1 Local Setup Checklist

Completed locally in this repository:

- Added Supabase schema file at `database/schema.sql`
- Added backend Supabase client at `backend/src/lib/supabase.js`
- Added ElevenLabs post-call webhook route at `backend/src/routes/webhook.js`
- Added backend endpoints in `backend/src/server.js`:
  - `POST /api/create-visit`
  - `POST /api/link-conversation`
  - `POST /webhook/elevenlabs-postcall`
  - Existing `GET /api/health`, `POST /api/triage`, `POST /api/tts`
- Added frontend Supabase helper at `frontend/src/lib/supabase.js`
- Added voice kiosk page at `frontend/src/app/kiosk/page.js`
- Wired home CTA buttons to `/kiosk`
- Added local env templates:
  - `backend/.env.example`
  - `frontend/.env.local.example`

Manual steps still required by you (keys/cloud dashboard work):

1. Run `database/schema.sql` in Supabase SQL Editor
2. Fill `.env` and `frontend/.env.local` with your real keys
3. Configure ElevenLabs Agent (Gemini model + post-call webhook)
4. Start ngrok and update webhook URL in ElevenLabs
5. Run backend and frontend and complete end-to-end testing
