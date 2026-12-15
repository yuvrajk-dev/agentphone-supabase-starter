import express from 'express';
import { sendFollowupSms } from '../lib/agentphone.js';
import { verifyAgentPhoneSignature } from '../lib/hmac.js';
import { formatSupabaseError, supabase } from '../lib/supabase.js';

const router = express.Router();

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

  const messageText = data.message || data.body || data.text || data.transcript || null;
  const history = Array.isArray(payload?.recentHistory)
    ? payload.recentHistory.map((item) => ({
        role: item.direction === 'outbound' ? 'agent' : 'user',
        content: item.content || '',
      }))
    : null;
  const transcriptTurn = messageText
    ? [
        ...(history || []),
        { role: data.direction === 'outbound' ? 'agent' : 'user', content: messageText },
      ]
    : history;

  const { error } = await supabase.from('agent_logs').insert({
    call_id: callId || data.conversationId || data.messageId || data.id || null,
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

  const extra =
    event === 'agent.message' && channel === 'voice'
      ? { text: 'Thanks for calling. Your message has been logged.' }
      : {};
  return { action: 'inserted_message', event, ...extra };
}

/**
 * Webhook route uses express.raw() so HMAC-SHA256 verifies exact raw bytes.
 */
router.post('/', express.raw({ type: 'application/json' }), async (req, res) => {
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
    return res.status(500).json({ error: formatSupabaseError(err) });
  }
});

export default router;
