# agentphone-supabase-starter

Full-stack **React + Express 5 + Supabase** starter kit for building voice and messaging workflows on [AgentPhone](https://agentphone.ai).

Receives and verifies AgentPhone HMAC webhooks, persists call/SMS lifecycles in Supabase Postgres (`public.agent_logs` with Row Level Security enabled), launches outbound AI calls and texts via a PIN-protected API, and ships with a `$0` built-in webhook simulator for instant local or live testing.

- **Live Dashboard:** https://agentphone-supabase-starter.vercel.app
- **API Health Check:** https://agentphone-supabase-starter-api.onrender.com/api/health *(hosted on Render free tier — allow ~30s cold wake if idle)*

---

## Features

- **Verified Webhook Receiver (`POST /api/agentphone-webhook`):** Mounted before `express.json()` with `express.raw({ type: 'application/json' })` so HMAC-SHA256 checks exact raw request bytes against `"{timestamp}.{rawBody}"` using `crypto.timingSafeEqual` and a 5-minute replay guard.
- **All 9 AgentPhone Events Handled:** `agent.call_started`, `agent.call_ended`, `agent.message`, `agent.message_delivered`, `agent.message_read`, `agent.message_failed`, `agent.reaction`, `agent.contact_shared`, and `number.released` (with single-row lifecycle correlation and multi-turn `recentHistory` deduplication).
- **Supabase Postgres Persistence (`schema.sql`):** Stores structured status, summaries, JSONB transcripts, `_timeline` event updates, and full `raw_payload` in `public.agent_logs` with RLS enabled and zero anonymous client policies.
- **Live Outbound Dispatch (`POST /api/dispatch`):** Launch real AI voice calls or SMS via AgentPhone's REST API, protected by `x-demo-pin` (`crypto.timingSafeEqual`) plus a 15-minute lockout after 5 failed attempts.
- **Manual Call Sync Fallback (`POST /api/logs/:id/sync`):** Pull live call status and transcript directly from AgentPhone (`GET /v1/calls/{call_id}`) if `agent.call_ended` was disabled or missed.
- **$0 Built-In Simulator (`POST /api/simulate-webhook`):** Replicates live Voice Call (`queued` → `in_progress` → `completed`) and Text/SMS (`sent` → `delivered` → `read` → `received`) progressions signed with your webhook secret (5-second cooldown per IP).

---

## Project Structure

```text
agentphone-supabase-starter/
├── AGENTS.md                  # Builder spec & security invariants
├── schema.sql                 # Supabase Postgres table + RLS + indexes
├── render.yaml                # Render Web Service blueprint (server/)
├── server/                    # Express 5 backend (PORT=5000)
│   ├── index.js               # Entry point (trust proxy, CORS, raw webhook route first)
│   ├── .env.example
│   ├── data/simulatorMocks.js # 5 realistic B2B call & SMS scenarios
│   ├── lib/
│   │   ├── agentphone.js      # AgentPhone REST API helper (POST/GET + follow-up SMS)
│   │   ├── hmac.js            # HMAC-SHA256 signing & timing-safe verification
│   │   ├── rateLimit.js       # Hashed-IP cooldown & failure lockout with auto-cleanup
│   │   └── supabase.js        # Backend Supabase client (sb_secret_...)
│   └── routes/
│       ├── health.js          # GET /api/health
│       ├── logs.js            # GET /api/logs + POST /api/logs/:id/sync
│       ├── webhook.js         # POST /api/agentphone-webhook
│       ├── simulate.js        # POST /api/simulate-webhook
│       └── dispatch.js        # POST /api/dispatch
└── client/                    # Vite + React 19 + Tailwind v4 dashboard
    ├── vercel.json            # SPA rewrite config
    ├── .env.example
    └── src/
        ├── App.jsx
        ├── lib/api.js
        └── components/
            ├── Sidebar.jsx
            ├── SupabaseLogsView.jsx
            ├── SimulatorView.jsx
            ├── DispatchView.jsx
            ├── SetupView.jsx
            ├── InfoTip.jsx
            └── Icons.jsx
```

---

## API Contract

| Method & Path | Purpose | Security |
| :--- | :--- | :--- |
| `GET /api/health` | Server, Supabase, and env readiness check | Public (booleans only) |
| `GET /api/logs` | Fetch latest 50 rows from `public.agent_logs` | Backend `sb_secret_...` |
| `POST /api/logs/:id/sync` | Sync live call status & transcript from AgentPhone | Backend `AGENTPHONE_API_KEY` |
| `POST /api/agentphone-webhook` | Receive & persist signed AgentPhone events | Raw-body HMAC-SHA256 + 5m window |
| `POST /api/simulate-webhook` | Fire signed call/SMS lifecycle simulation (`$0`) | 5s hashed-IP cooldown |
| `POST /api/dispatch` | Launch real outbound AI call or SMS | `x-demo-pin` + 5-fail/15m lockout |

---

## Quick Local Setup

### 1. Create Supabase Table
1. Create a project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** and run the contents of [`schema.sql`](./schema.sql).
3. Copy your **Project URL** (`https://<ref>.supabase.co`) and **Secret key** (`sb_secret_...`). Never put secret keys in `client/`.

### 2. Configure Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
```
Fill in `server/.env`:
- `PORT=5000`
- `CLIENT_URL=http://localhost:5173`
- `SUPABASE_URL` & `SUPABASE_SECRET_KEY`
- `AGENTPHONE_API_KEY`, `AGENTPHONE_AGENT_ID`, `AGENTPHONE_NUMBER_ID`, `AGENTPHONE_WEBHOOK_SECRET`
- `DEMO_PIN` (a passcode for `POST /api/dispatch`)

Start the backend:
```bash
npm run dev
```

### 3. Configure Frontend (`client/`)
```bash
cd client
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173`. Run a `$0` simulation from **Webhook Simulator** to see `queued` → `in_progress` → `completed` stream live into **Supabase Logs**.

---

## Deploy to Render (Backend) & Vercel (Frontend)

### 1. Deploy Backend on Render
1. Push this repo to GitHub and create a **Web Service** on [Render](https://render.com) (or use [`render.yaml`](./render.yaml)).
2. Set **Root Directory** to `server`, **Build Command** to `npm install`, **Start Command** to `npm start`, and **Health Check Path** to `/api/health`.
3. Add all environment variables from [`server/.env.example`](./server/.env.example) (set `CLIENT_URL` to your Vercel URL once deployed, e.g. `https://your-app.vercel.app` — comma-separated if multiple origins).

### 2. Deploy Frontend on Vercel
1. Import the GitHub repo in [Vercel](https://vercel.com) with **Root Directory** set to `client` (framework preset: **Vite**).
2. Add environment variable `VITE_API_URL=https://your-render-service.onrender.com`.
3. Update `CLIENT_URL` on Render to match your live Vercel domain.

### 3. Connect AgentPhone Webhooks
1. In your [AgentPhone](https://agentphone.ai) dashboard → **Webhooks**, set **Project Default Webhook URL** to:
   ```text
   https://your-render-service.onrender.com/api/agentphone-webhook
   ```
2. Set **Signing Secret** to match `AGENTPHONE_WEBHOOK_SECRET` on Render and enable the events you want (`Call started`, `Call ended`, `Text message received`, `Message delivered`, `Message read`, `Message failed`, etc.).

---

## Security Checklist Before Going Public
- Rotate `SUPABASE_SECRET_KEY`, `AGENTPHONE_API_KEY`, `AGENTPHONE_WEBHOOK_SECRET`, and `DEMO_PIN` if any test value was ever shared.
- Keep `public.agent_logs` behind RLS with no `anon` access policies so only your Express backend reads/writes rows.
- Never deploy with `.env` tracked in Git (`.gitignore` excludes `.env` and `.env.*` while keeping `.env.example`).
