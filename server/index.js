import crypto from 'crypto';
import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import { createClient } from '@supabase/supabase-js';

const PORT = Number(process.env.PORT) || 5000;
const AGENTPHONE_API_BASE = 'https://api.agentphone.ai';
const FIVE_MINUTES_MS = 5 * 60 * 1000;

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

/**
 * Verifies AgentPhone's HMAC-SHA256 webhook signature and 5-minute replay window.
 * Supports X-Webhook-Signature-v2 (raw hex) and legacy X-Webhook-Signature (sha256=hex).
 */
function verifyAgentPhoneSignature(rawBody, signatureHeader, timestampHeader, secret) {
  if (!secret) {
    return { ok: false, status: 500, error: 'AGENTPHONE_WEBHOOK_SECRET is not configured' };
  }
  if (!signatureHeader || !timestampHeader) {
    return { ok: false, status: 400, error: 'Missing X-Webhook-Signature or X-Webhook-Timestamp' };
  }

  const timestampSec = Number(timestampHeader);
  if (!Number.isFinite(timestampSec)) {
    return { ok: false, status: 400, error: 'Invalid X-Webhook-Timestamp' };
  }

  if (Math.abs(Date.now() - timestampSec * 1000) > FIVE_MINUTES_MS) {
    return { ok: false, status: 401, error: 'Webhook timestamp outside 5-minute tolerance window' };
  }

  const normalizedSig = String(signatureHeader).replace(/^sha256=/, '').trim();
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${timestampHeader}.${rawBody}`)
    .digest('hex');

  const sigBuf = Buffer.from(normalizedSig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');

  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, status: 401, error: 'Invalid HMAC signature' };
  }

  return { ok: true };
}

/**
 * Sends a follow-up SMS via AgentPhone when an outbound call opts into auto-SMS.
 */
async function sendFollowupSms(toNumber, text) {
  const apiKey = process.env.AGENTPHONE_API_KEY;
  const numberId = process.env.AGENTPHONE_NUMBER_ID;
  if (!apiKey || !numberId || !toNumber) return false;

  try {
    const res = await fetch(`${AGENTPHONE_API_BASE}/v1/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        number_id: numberId,
        to_number: toNumber,
        body: text,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function findLogByCallId(callId) {
  if (!callId) return null;
  const { data } = await supabase
    .from('agent_logs')
    .select('*')
    .eq('call_id', callId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data || null;
}

/**
 * Persists verified AgentPhone webhook events (call_started, call_ended, message) to Supabase.
 */
async function handleAgentPhoneEvent(payload) {
  const event = payload?.event || 'unknown';
  const channel = payload?.channel || 'voice';
  const data = payload?.data || {};
  const callId = data.callId || data.call_id || null;

  if (event === 'agent.call_started') {
    const existing = await findLogByCallId(callId);
    if (existing) {
      const { error } = await supabase
        .from('agent_logs')
        .update({
          event_type: event,
          status: 'in_progress',
          hmac_verified: true,
          raw_payload: payload,
        })
        .eq('id', existing.id);
      if (error) throw error;
      return { action: 'updated_in_progress', callId };
    }

    const { error } = await supabase.from('agent_logs').insert({
      call_id: callId,
      channel,
      direction: data.direction || 'inbound',
      to_number: data.to || data.from || null,
      event_type: event,
      status: 'in_progress',
      hmac_verified: true,
      raw_payload: payload,
    });
    if (error) throw error;
    return { action: 'inserted_in_progress', callId };
  }

  if (event === 'agent.call_ended') {
    const status = data.status || 'completed';
    const summary = data.summary || 'Call completed.';
    const transcript = Array.isArray(data.transcript) ? data.transcript : null;
    const recipientNumber = data.direction === 'inbound' ? data.from : data.to || data.from;
    const existing = await findLogByCallId(callId);

    const shouldFollowup =
      Boolean(existing?.raw_payload?.autoFollowupSms || payload?.autoFollowupSms) &&
      data.callSuccessful !== false;

    const followupSent = shouldFollowup
      ? await sendFollowupSms(recipientNumber, `Thanks for speaking with us! Summary: ${summary}`)
      : false;

    if (existing) {
      const { error } = await supabase
        .from('agent_logs')
        .update({
          event_type: event,
          status,
          hmac_verified: true,
          summary,
          transcript,
          followup_sms_sent: followupSent || existing.followup_sms_sent,
          raw_payload: payload,
        })
        .eq('id', existing.id);
      if (error) throw error;
      return { action: 'updated_call_ended', callId, followupSent };
    }

    const { error } = await supabase.from('agent_logs').insert({
      call_id: callId,
      channel,
      direction: data.direction || 'outbound',
      to_number: recipientNumber || null,
      objective: payload?.objective || data.objective || null,
      event_type: event,
      status,
      hmac_verified: true,
      summary,
      transcript,
      followup_sms_sent: followupSent,
      raw_payload: payload,
    });
    if (error) throw error;
    return { action: 'inserted_call_ended', callId, followupSent };
  }

  const messageText = data.body || data.text || data.transcript || null;
  const transcriptTurn = messageText
    ? [{ role: data.direction === 'outbound' ? 'agent' : 'user', content: messageText }]
    : data.recentHistory || null;

  const { error } = await supabase.from('agent_logs').insert({
    call_id: callId || data.messageId || data.id || null,
    channel,
    direction: data.direction || 'inbound',
    to_number: data.from || data.to || null,
    objective: messageText,
    event_type: event,
    status: 'received',
    hmac_verified: true,
    summary: messageText ? `${channel.toUpperCase()}: ${messageText.slice(0, 140)}` : event,
    transcript: transcriptTurn,
    raw_payload: payload,
  });
  if (error) throw error;
  return { action: 'inserted_message', event };
}

/**
 * Webhook route MUST use express.raw() BEFORE app.use(express.json())
 * so HMAC-SHA256 verifies the exact raw bytes sent by AgentPhone.
 */
app.post(
  '/api/agentphone-webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    try {
      const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
      const signature =
        req.headers['x-webhook-signature-v2'] || req.headers['x-webhook-signature'];
      const timestamp = req.headers['x-webhook-timestamp'];

      const check = verifyAgentPhoneSignature(
        rawBody,
        signature,
        timestamp,
        process.env.AGENTPHONE_WEBHOOK_SECRET
      );

      if (!check.ok) {
        return res.status(check.status).json({ error: check.error });
      }

      const payload = JSON.parse(rawBody);
      const result = await handleAgentPhoneEvent(payload);
      return res.status(200).json({ received: true, hmacVerified: true, ...result });
    } catch (err) {
      console.error('Webhook processing error:', err);
      return res.status(500).json({ error: err.message || 'Webhook processing failed' });
    }
  }
);

app.use(express.json());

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

app.get('/api/logs', async (_req, res) => {
  try {
    const { data, error } = await supabase
      .from('agent_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    return res.json({ logs: data || [] });
  } catch (err) {
    console.error('GET /api/logs error:', err);
    return res.status(500).json({ error: err.message || 'Failed to fetch logs' });
  }
});

app.listen(PORT, () => {
  console.log(`AgentPhone starter server running on http://localhost:${PORT}`);
});
