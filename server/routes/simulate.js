import express from 'express';
import {
  buildSimulatedPayload,
  buildTimedSimulationSequence,
} from '../data/simulatorMocks.js';
import { signWebhookPayload } from '../lib/hmac.js';
import { createFixedWindowLimiter } from '../lib/rateLimit.js';
import { formatSupabaseError, supabase } from '../lib/supabase.js';

const router = express.Router();
const simulateCooldown = createFixedWindowLimiter({
  maxRequests: 1,
  windowMs: 5 * 1000,
  message: 'Simulator cooldown active (5s limit).',
});

async function dispatchSignedWebhook(port, secret, payload) {
  const freshPayload = { ...payload, timestamp: new Date().toISOString() };
  const timestamp = String(Math.floor(Date.now() / 1000));
  const rawBody = JSON.stringify(freshPayload);
  const signature = signWebhookPayload(timestamp, rawBody, secret);

  const webhookRes = await fetch(`http://127.0.0.1:${port}/api/agentphone-webhook`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Timestamp': timestamp,
      'X-Webhook-Signature': `sha256=${signature}`,
      'X-Webhook-Event': freshPayload.event,
    },
    body: rawBody,
  });

  const webhookData = await webhookRes.json();
  return {
    ok: webhookRes.ok,
    status: webhookRes.status,
    signaturePreview: `${signature.slice(0, 12)}...`,
    webhookData,
  };
}

router.post('/', async (req, res) => {
  try {
    const clientIp = req.ip || 'unknown';
    const limit = simulateCooldown(clientIp);
    if (!limit.allowed) {
      return res.status(429).json({
        error: limit.error,
        retryAfterSeconds: limit.retryAfterSeconds,
      });
    }

    const secret = process.env.AGENTPHONE_WEBHOOK_SECRET;
    if (!secret) {
      return res.status(500).json({ error: 'AGENTPHONE_WEBHOOK_SECRET is missing in server/.env' });
    }

    const { eventType, toNumber, objective, mode = 'call' } = req.body || {};
    const cleanMode = mode === 'sms' ? 'sms' : 'call';
    const cleanNumber = toNumber ? String(toNumber).trim() : '';
    const cleanObjective = objective ? String(objective).trim() : '';
    const port = req.socket?.localPort || Number(process.env.PORT) || 5000;

    // Backwards-compatible single-event trigger if a caller specifies eventType explicitly
    if (eventType) {
      const { scenarioId, payload } = buildSimulatedPayload({
        eventType: String(eventType).trim(),
        mode: cleanMode,
        toNumber: cleanNumber,
        objective: cleanObjective,
        agentId: process.env.AGENTPHONE_AGENT_ID,
        numberId: process.env.AGENTPHONE_NUMBER_ID,
      });
      const delivery = await dispatchSignedWebhook(port, secret, payload);
      if (!delivery.ok) {
        return res.status(delivery.status).json(delivery.webhookData);
      }
      return res.status(200).json({
        simulated: true,
        mode: cleanMode,
        scenarioId,
        event: payload.event,
        signaturePreview: delivery.signaturePreview,
        webhookResponse: delivery.webhookData,
      });
    }

    // Default timed sequence replicating all stages of a live AgentPhone call/SMS
    const { scenarioId, initialRow, steps } = buildTimedSimulationSequence({
      mode: cleanMode,
      toNumber: cleanNumber,
      objective: cleanObjective,
      agentId: process.env.AGENTPHONE_AGENT_ID,
      numberId: process.env.AGENTPHONE_NUMBER_ID,
    });

    const { data: row, error } = await supabase
      .from('agent_logs')
      .insert(initialRow)
      .select()
      .single();

    if (error) throw error;

    for (const step of steps) {
      setTimeout(() => {
        dispatchSignedWebhook(port, secret, step.payload).catch((err) => {
          console.error(`Delayed simulated webhook (${step.payload.event}) failed:`, err);
        });
      }, step.delayMs);
    }

    return res.status(200).json({
      simulated: true,
      mode: cleanMode,
      scenarioId,
      event: initialRow.event_type,
      log: row,
      timeline: steps.map((step) => ({
        event: step.payload.event,
        label: step.label,
        delayMs: step.delayMs,
        status: 'scheduled',
      })),
    });
  } catch (err) {
    console.error('POST /api/simulate-webhook error:', err);
    return res.status(500).json({ error: formatSupabaseError(err) });
  }
});

export default router;
