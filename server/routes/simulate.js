import express from 'express';
import { buildSimulatedBatch } from '../data/simulatorMocks.js';
import { signWebhookPayload } from '../lib/hmac.js';
import { createFixedWindowLimiter } from '../lib/rateLimit.js';

const router = express.Router();
const simulateCooldown = createFixedWindowLimiter({
  maxRequests: 1,
  windowMs: 2 * 60 * 1000,
  message: 'Simulator cooldown active (2 min limit).',
});

async function dispatchSignedWebhook(port, secret, payload) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const rawBody = JSON.stringify(payload);
  const signature = signWebhookPayload(timestamp, rawBody, secret);

  const webhookRes = await fetch(`http://127.0.0.1:${port}/api/agentphone-webhook`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Webhook-Timestamp': timestamp,
      'X-Webhook-Signature': `sha256=${signature}`,
      'X-Webhook-Event': payload.event,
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

    const { events, eventType, toNumber, objective, mode = 'call' } = req.body || {};
    const requestedEvents =
      Array.isArray(events) && events.length > 0
        ? events
        : eventType
          ? [String(eventType).trim()]
          : [];

    const { scenarioId, items } = buildSimulatedBatch({
      events: requestedEvents,
      mode,
      toNumber: toNumber ? String(toNumber).trim() : '',
      objective: objective ? String(objective).trim() : '',
      agentId: process.env.AGENTPHONE_AGENT_ID,
      numberId: process.env.AGENTPHONE_NUMBER_ID,
    });

    const port = req.socket?.localPort || Number(process.env.PORT) || 5000;
    const results = [];

    for (const item of items) {
      const delivery = await dispatchSignedWebhook(port, secret, item.payload);
      if (!delivery.ok) {
        return res.status(delivery.status).json(delivery.webhookData);
      }
      results.push({
        event: item.payload.event,
        signaturePreview: delivery.signaturePreview,
        webhookResponse: delivery.webhookData,
      });
    }

    const last = results[results.length - 1];
    return res.status(200).json({
      simulated: true,
      scenarioId,
      event: last.event,
      events: results.map((r) => r.event),
      signaturePreview: results[0].signaturePreview,
      results,
      webhookResponse: last.webhookResponse,
    });
  } catch (err) {
    console.error('POST /api/simulate-webhook error:', err);
    return res.status(500).json({ error: err.message || 'Simulation failed' });
  }
});

export default router;
