import crypto from 'crypto';
import express from 'express';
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

    const {
      toNumber = '+14155550199',
      objective = 'Confirm tomorrow 4 PM product walkthrough',
      mode = 'call',
    } = req.body || {};

    const cleanNumber = String(toNumber).trim() || '+14155550199';
    const cleanObjective = String(objective).trim() || 'Confirm tomorrow 4 PM product walkthrough';
    const timestamp = String(Math.floor(Date.now() / 1000));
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
    const signature = signWebhookPayload(timestamp, rawBody, secret);
    const port = req.socket?.localPort || Number(process.env.PORT) || 5000;

    const webhookRes = await fetch(`http://127.0.0.1:${port}/api/agentphone-webhook`, {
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

export default router;
