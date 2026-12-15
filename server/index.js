import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import { createClient } from '@supabase/supabase-js';

const PORT = Number(process.env.PORT) || 5000;

const SUPABASE_KEY =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!process.env.SUPABASE_URL || !SUPABASE_KEY) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_SECRET_KEY in server/.env (see server/.env.example)'
  );
  process.exit(1);
}

const supabase = createClient(process.env.SUPABASE_URL, SUPABASE_KEY);

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      const normalized = origin ? origin.replace(/\/+$/, '') : '';
      if (!origin || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
  })
);

// NOTE: Webhook route (Segment 2) will go BEFORE express.json() so it receives raw bytes.

app.get('/api/health', async (_req, res) => {
  try {
    const { error } = await supabase
      .from('agent_logs')
      .select('id', { count: 'exact', head: true });

    if (error) {
      return res.status(500).json({
        ok: false,
        supabaseConnected: false,
        error: error.message,
      });
    }

    return res.json({
      ok: true,
      supabaseConnected: true,
      configured: {
        supabase: Boolean(process.env.SUPABASE_URL && SUPABASE_KEY),
        agentphoneApi: Boolean(process.env.AGENTPHONE_API_KEY),
        agentId: Boolean(process.env.AGENTPHONE_AGENT_ID),
        numberId: Boolean(process.env.AGENTPHONE_NUMBER_ID),
        webhookSecret: Boolean(process.env.AGENTPHONE_WEBHOOK_SECRET),
      },
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      supabaseConnected: false,
      error: err.message || 'Health check failed',
    });
  }
});

app.listen(PORT, () => {
  console.log(`AgentPhone starter server running on http://localhost:${PORT}`);
});
