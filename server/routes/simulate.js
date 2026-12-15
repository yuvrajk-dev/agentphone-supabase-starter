import express from 'express';
import { buildSimulatedPayload } from '../data/simulatorMocks.js';
import { signWebhookPayload } from '../lib/hmac.js';
import { createFixedWindowLimiter } from '../lib/rateLimit.js';

const router = express.Router();
const simulateCooldown = createFixedWindowLimiter({
  maxRequests: 1,
  windowMs: 2 * 60 * 1000,
  message: 'Simulator cooldown active (2 min limit).',
});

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
    const { scenarioId, payload } = buildSimulatedPayload({
      eventType: eventType ? String(eventType).trim() : '',
      mode,
      toNumber: toNumber ? String(toNumber).trim() : '',
      objective: objective ? String(objective).trim() : '',
      agentId: process.env.AGENTPHONE_AGENT_ID,
      numberId: process.env.AGENTPHONE_NUMBER_ID,
    });

    const timestamp = String(Math.floor(Date.now() / 1000));
    const rawBody = JSON.stringify(payload);
    const signature = signWebhookPayload(timestamp, rawBody, secret);
    const port = req.socket?.localPort || Number(process.env.PORT) || 5000;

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
    if (!webhookRes.ok) {
      return res.status(webhookRes.status).json(webhookData);
    }

    return res.status(200).json({
      simulated: true,
      scenarioId,
      event: payload.event,
      signaturePreview: `${signature.slice(0, 12)}...`,
      webhookResponse: webhookData,
    });
  } catch (err) {
    console.error('POST /api/simulate-webhook error:', err);
    return res.status(500).json({ error: err.message || 'Simulation failed' });
  }
});

export default router;
