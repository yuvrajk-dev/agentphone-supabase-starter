import crypto from 'crypto';
import express from 'express';
import { callAgentPhoneApi } from '../lib/agentphone.js';
import { createFailureLockout } from '../lib/rateLimit.js';
import { formatSupabaseError, supabase } from '../lib/supabase.js';
import { appendEventTimeline, findMessagingLog, mergeTranscript } from './webhook.js';

const router = express.Router();
const pinLockout = createFailureLockout({
  maxFailures: 5,
  windowMs: 15 * 60 * 1000,
});

function pinsMatch(provided, expected) {
  const a = Buffer.from(String(provided || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

router.post('/', async (req, res) => {
  try {
    const clientIp = req.ip || 'unknown';
    const lock = pinLockout.isBlocked(clientIp);
    if (lock.blocked) {
      return res.status(429).json({
        error: `Too many failed PIN attempts. Try again in ${lock.retryAfterSeconds}s.`,
      });
    }

    const demoPin = process.env.DEMO_PIN;
    if (!demoPin) {
      return res.status(500).json({ error: 'DEMO_PIN is not configured in server/.env' });
    }

    const providedPin = req.headers['x-demo-pin'] || req.body?.pin;
    if (!pinsMatch(providedPin, demoPin)) {
      pinLockout.recordFailure(clientIp);
      return res.status(401).json({
        error:
          'Invalid Demo PIN. Use "Simulate Signed Webhook" to test for free, or enter the Demo PIN.',
      });
    }
    pinLockout.clear(clientIp);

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

      const convId = apiRes.data.conversationId || apiRes.data.conversation_id || null;
      const msgStatus = apiRes.data.status || 'sent';
      const existingThread = await findMessagingLog(
        { conversationId: convId, messageId: apiRes.data.id || apiRes.data.messageId },
        cleanNumber
      );

      if (existingThread && !existingThread.call_id?.startsWith('conv_sim_')) {
        const { data: updatedRow, error } = await supabase
          .from('agent_logs')
          .update({
            call_id: convId || existingThread.call_id,
            event_type: 'dispatch.sms',
            status: msgStatus,
            summary: `Outbound SMS sent: ${cleanObjective.slice(0, 120)}`,
            transcript: mergeTranscript(existingThread.transcript, [
              { role: 'agent', content: cleanObjective },
            ]),
            raw_payload: appendEventTimeline(existingThread, 'dispatch.sms', msgStatus, apiRes.data),
          })
          .eq('id', existingThread.id)
          .select()
          .single();

        if (error) throw error;
        return res.status(201).json({ log: updatedRow, agentphone: apiRes.data });
      }

      const { data: row, error } = await supabase
        .from('agent_logs')
        .insert({
          call_id: convId || apiRes.data.id || apiRes.data.messageId || null,
          channel: 'sms',
          direction: 'outbound',
          to_number: cleanNumber,
          objective: cleanObjective,
          event_type: 'dispatch.sms',
          status: msgStatus,
          hmac_verified: false,
          summary: `Outbound SMS sent: ${cleanObjective.slice(0, 120)}`,
          transcript: [{ role: 'agent', content: cleanObjective }],
          raw_payload: appendEventTimeline(null, 'dispatch.sms', msgStatus, apiRes.data),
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
        summary: 'Dialing recipient — waiting for call pickup...',
        raw_payload: {
          ...apiRes.data,
          autoFollowupSms: Boolean(autoFollowupSms),
          _timeline: [
            {
              event: 'dispatch.call',
              status: apiRes.data.status || 'queued',
              at: new Date().toISOString(),
            },
          ],
        },
      })
      .select()
      .single();

    if (error) throw error;
    return res.status(201).json({ log: row, agentphone: apiRes.data });
  } catch (err) {
    console.error('POST /api/dispatch error:', err);
    return res.status(500).json({ error: formatSupabaseError(err) });
  }
});

export default router;
