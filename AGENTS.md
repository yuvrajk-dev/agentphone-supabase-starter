# AGENTS.md — Builder Guide & Spec

Short, coherent spec for building `agentphone-supabase-starter` (`React + Express + Supabase`) using agentic coding.

## Working Rules
1. **Loop:** `Plan → Build → Test → Repeat` in small segments. Never move to the next segment until the current one is tested and verified.
2. **Never Guess:** Do not assume API schemas, webhook payloads, database columns, or requirements. Verify against `docs.agentphone.ai`, `schema.sql`, or existing files—and **ask the user** if anything is unclear or unverified.
3. **Keep Code Clean:** Small single-purpose helpers, shallow nesting, no duplicated logic, and zero secrets in `client/` or git.

---

## Architecture
- **`schema.sql`** — Postgres schema (`public.agent_logs`, RLS enabled).
- **`server/`** — Express 5 API + AgentPhone webhook receiver (`PORT=5000`).
- **`client/`** — Vite + React + Tailwind v4 dashboard (`localhost:5173`).

### Security Invariants
- `POST /api/agentphone-webhook` **must** use `express.raw({ type: 'application/json' })` and sit **before** `app.use(express.json())` so HMAC-SHA256 checks the exact raw bytes.
- Verify `X-Webhook-Timestamp` is within 5 minutes (`300s`) and compare `HMAC-SHA256(AGENTPHONE_WEBHOOK_SECRET, "${timestamp}.${rawBody}")` via `crypto.timingSafeEqual`.
- `SUPABASE_SECRET_KEY` (`sb_secret_...`), `AGENTPHONE_API_KEY`, and `AGENTPHONE_WEBHOOK_SECRET` stay strictly in `server/.env`.
- `POST /api/dispatch` requires `x-demo-pin` matching `DEMO_PIN` so public visitors cannot drain credits; `POST /api/simulate-webhook` stays public (`$0`).

---

## Database Contract (`public.agent_logs`)
Columns: `id`, `call_id`, `channel` (`voice|sms|...`), `direction` (`outbound|inbound`), `to_number`, `objective`, `event_type`, `status`, `hmac_verified`, `summary`, `transcript` (`jsonb`), `followup_sms_sent`, `raw_payload` (`jsonb`), `created_at`.

---

## API Contract (`server/` ↔ `client/`)
| Method & Path | Purpose | Request / Response |
| :--- | :--- | :--- |
| `GET /api/health` | Server + Supabase + env readiness check | `{ ok, supabaseConnected, configured: { ... } }` |
| `POST /api/agentphone-webhook` | AgentPhone webhook (all 9 call, messaging & system events) | Raw JSON + `X-Webhook-Signature` / `-v2` & `X-Webhook-Timestamp` → `200 { received, hmacVerified }` |
| `GET /api/logs` | Fetch latest 50 rows from `agent_logs` | `{ logs: [...] }` |
| `POST /api/logs/:id/sync` | Fallback sync of live voice call from AgentPhone REST API | `200 { synced, log }` |
| `POST /api/dispatch` | Trigger live AgentPhone call/SMS (PIN-protected) | `{ mode: 'call'|'sms', toNumber, objective, autoFollowupSms }` + `x-demo-pin` → `201 { log, agentphone }` |
| `POST /api/simulate-webhook` | Sign & fire sample event into `/api/agentphone-webhook` | `{ mode: 'call'|'sms', toNumber, objective }` → `200 { simulated, event, webhookResponse }` |
