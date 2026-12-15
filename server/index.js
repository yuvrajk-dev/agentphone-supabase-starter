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
 * Calls AgentPhone REST API with bearer auth and parses JSON safely.
 */
async function callAgentPhoneApi(path, payload) {
  const apiKey = process.env.AGENTPHONE_API_KEY;
  if (!apiKey) {
    return { ok: false, status: 500, data: { message: 'AGENTPHONE_API_KEY is missing in server/.env' } };
  }

  const res = await fetch(`${AGENTPHONE_API_BASE}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

/**
 * Sends a follow-up SMS via AgentPhone when an outbound call opts into auto-SMS.
 */
async function sendFollowupSms(toNumber, text) {
  const numberId = process.env.AGENTPHONE_NUMBER_ID;
  if (!numberId || !toNumber) return false;

  try {
    const res = await callAgentPhoneApi('/v1/messages', {
      number_id: numberId,
      to_number: toNumber,
      body: text,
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

app.post('/api/dispatch', async (req, res) => {
  try {
    const demoPin = process.env.DEMO_PIN;
    const providedPin = req.headers['x-demo-pin'] || req.body?.pin;
    if (demoPin && String(providedPin || '') !== String(demoPin)) {
      return res.status(401).json({
        error:
          'Invalid Demo PIN. Use "Simulate Signed Webhook" to test for free, or enter the Demo PIN.',
      });
    }

    const { mode = 'call', toNumber, objective, autoFollowupSms = false } = req.body || {};
    if (mode !== 'call' && mode !== 'sms') {
      return res.status(400).json({ error: 'Mode must be "call" or "sms".' });
    }

    const cleanNumber = String(toNumber || '').trim();
    if (!/^\+[1-9]\d{7,14}$/.test(cleanNumber)) {
      return res.status(400).json({
        error: 'Enter a valid E.164 phone number (e.g. +14155550123).',
      });
    }

    const cleanObjective = String(objective || '').trim();
    if (!cleanObjective) {
      return res.status(400).json({ error: 'Enter a call objective or message body.' });
    }

    if (mode === 'sms') {
      const numberId = process.env.AGENTPHONE_NUMBER_ID;
      if (!numberId) {
        return res.status(500).json({ error: 'AGENTPHONE_NUMBER_ID is missing in server/.env' });
      }

      const apiRes = await callAgentPhoneApi('/v1/messages', {
        number_id: numberId,
        to_number: cleanNumber,
        body: cleanObjective,
      });

      if (!apiRes.ok) {
        return res.status(apiRes.status).json({
          error:
            apiRes.data?.error?.message ||
            apiRes.data?.message ||
            'AgentPhone SMS request failed',
          details: apiRes.data,
        });
      }

      const { data: row, error } = await supabase
        .from('agent_logs')
        .insert({
          call_id: apiRes.data.id || apiRes.data.messageId || null,
          channel: 'sms',
          direction: 'outbound',
          to_number: cleanNumber,
          objective: cleanObjective,
          event_type: 'dispatch.sms',
          status: apiRes.data.status || 'sent',
          hmac_verified: false,
          summary: `Outbound SMS sent: ${cleanObjective.slice(0, 120)}`,
          transcript: [{ role: 'agent', content: cleanObjective }],
          raw_payload: apiRes.data,
        })
        .select()
        .single();

      if (error) throw error;
      return res.status(201).json({ log: row, agentphone: apiRes.data });
    }

    const agentId = process.env.AGENTPHONE_AGENT_ID;
    if (!agentId) {
      return res.status(500).json({ error: 'AGENTPHONE_AGENT_ID is missing in server/.env' });
    }

    const callBody = {
      agentId,
      toNumber: cleanNumber,
      systemPrompt: `You are a concise, polite AI voice assistant. Objective for this call: ${cleanObjective}`,
    };
    if (process.env.AGENTPHONE_NUMBER_ID) {
      callBody.fromNumberId = process.env.AGENTPHONE_NUMBER_ID;
    }

    const apiRes = await callAgentPhoneApi('/v1/calls', callBody);
    if (!apiRes.ok) {
      return res.status(apiRes.status).json({
        error:
          apiRes.data?.error?.message ||
          apiRes.data?.message ||
          'AgentPhone Call request failed',
        details: apiRes.data,
      });
    }

    const callId = apiRes.data.callId || apiRes.data.id || apiRes.data.data?.callId || null;

    const { data: row, error } = await supabase
      .from('agent_logs')
      .insert({
        call_id: callId,
        channel: 'voice',
        direction: 'outbound',
        to_number: cleanNumber,
        objective: cleanObjective,
        event_type: 'dispatch.call',
        status: apiRes.data.status || 'queued',
        hmac_verified: false,
        summary: 'Call queued via AgentPhone — awaiting webhook callback.',
        raw_payload: { ...apiRes.data, autoFollowupSms: Boolean(autoFollowupSms) },
      })
      .select()
      .single();

    if (error) throw error;
    return res.status(201).json({ log: row, agentphone: apiRes.data });
  } catch (err) {
    console.error('POST /api/dispatch error:', err);
    return res.status(500).json({ error: err.message || 'Dispatch failed' });
  }
});

app.post('/api/simulate-webhook', async (req, res) => {
  try {
    const secret = process.env.AGENTPHONE_WEBHOOK_SECRET;
    if (!secret) {
      return res.status(500).json({ error: 'AGENTPHONE_WEBHOOK_SECRET is missing in server/.env' });
    }

    const {
      toNumber = '+14155550199',
      objective = 'Confirm tomorrow 4 PM product walkthrough',
      mode = 'call',
    } = req.body || {};

    const cleanNumber = String(toNumber).trim() || '+14155550199';
    const cleanObjective = String(objective).trim() || 'Confirm tomorrow 4 PM product walkthrough';
    const nowUnix = Math.floor(Date.now() / 1000);
    const idSuffix = crypto.randomBytes(4).toString('hex');

    const samplePayload =
      mode === 'sms'
        ? {
            event: 'agent.message',
            channel: 'sms',
            timestamp: new Date().toISOString(),
            agentId: process.env.AGENTPHONE_AGENT_ID || 'agt_demo_starter',
            data: {
              messageId: `msg_sim_${idSuffix}`,
              numberId: process.env.AGENTPHONE_NUMBER_ID || 'num_demo_starter',
              direction: 'inbound',
              from: cleanNumber,
              to: '+19493925136',
              body: `Yes, 4 PM tomorrow works great! (${cleanObjective})`,
            },
          }
        : {
            event: 'agent.call_ended',
            channel: 'voice',
            timestamp: new Date().toISOString(),
            agentId: process.env.AGENTPHONE_AGENT_ID || 'agt_demo_starter',
            objective: cleanObjective,
            data: {
              callId: `call_sim_${idSuffix}`,
              numberId: process.env.AGENTPHONE_NUMBER_ID || 'num_demo_starter',
              direction: 'outbound',
              from: '+19493925136',
              to: cleanNumber,
              startedAt: new Date(Date.now() - 48 * 1000).toISOString(),
              endedAt: new Date().toISOString(),
              durationSeconds: 48,
              status: 'completed',
              callSuccessful: true,
              summary: `Confirmed lead callback for "${cleanObjective}". Prospect agreed to 4 PM slot.`,
              transcript: [
                {
                  role: 'agent',
                  content: `Hi! Calling quickly to ${cleanObjective.toLowerCase()}. Does tomorrow at 4 PM still work?`,
                },
                {
                  role: 'user',
                  content: 'Yes, 4 PM works for me. Please send a quick confirmation.',
                },
                {
                  role: 'agent',
                  content: 'Awesome, locked in for 4 PM tomorrow. Have a great day!',
                },
              ],
            },
          };

    const rawBody = JSON.stringify(samplePayload);
    const timestamp = String(nowUnix);
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${timestamp}.${rawBody}`)
      .digest('hex');

    const webhookRes = await fetch(`http://127.0.0.1:${PORT}/api/agentphone-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Timestamp': timestamp,
        'X-Webhook-Signature-v2': signature,
        'X-Webhook-Event': samplePayload.event,
      },
      body: rawBody,
    });

    const webhookData = await webhookRes.json();
    if (!webhookRes.ok) {
      return res.status(webhookRes.status).json(webhookData);
    }

    return res.status(200).json({
      simulated: true,
      event: samplePayload.event,
      signaturePreview: `${signature.slice(0, 12)}...`,
      webhookResponse: webhookData,
    });
  } catch (err) {
    console.error('POST /api/simulate-webhook error:', err);
    return res.status(500).json({ error: err.message || 'Simulation failed' });
  }
});

app.listen(PORT, () => {
  console.log(`AgentPhone starter server running on http://localhost:${PORT}`);
});
