import express from 'express';
import {
  buildSimulatedPayload,
  buildTimedSimulationSequence,
} from '../data/simulatorMocks.js';
import { signWebhookPayload } from '../lib/hmac.js';
import { createFixedWindowLimiter } from '../lib/rateLimit.js';

const router = express.Router();
const simulateCooldown = createFixedWindowLimiter({
  maxRequests: 1,
  windowMs: 2 * 60 * 1000,
  message: 'Simulator cooldown active (2 min limit).',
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

    // Default timed sequence replicating live AgentPhone call/SMS webhook progression
    const { scenarioId, steps } = buildTimedSimulationSequence({
      mode: cleanMode,
      toNumber: cleanNumber,
      objective: cleanObjective,
      agentId: process.env.AGENTPHONE_AGENT_ID,
      numberId: process.env.AGENTPHONE_NUMBER_ID,
    });

    const [firstStep, ...laterSteps] = steps;
    const firstDelivery = await dispatchSignedWebhook(port, secret, firstStep.payload);
    if (!firstDelivery.ok) {
      return res.status(firstDelivery.status).json(firstDelivery.webhookData);
    }

    for (const step of laterSteps) {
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
      event: firstStep.payload.event,
      signaturePreview: firstDelivery.signaturePreview,
      webhookResponse: firstDelivery.webhookData,
      timeline: steps.map((step, idx) => ({
        event: step.payload.event,
        label: step.label,
        delayMs: step.delayMs,
        status: idx === 0 ? 'sent' : 'scheduled',
      })),
    });
  } catch (err) {
    console.error('POST /api/simulate-webhook error:', err);
    return res.status(500).json({ error: err.message || 'Simulation failed' });
  }
});

export default router;
