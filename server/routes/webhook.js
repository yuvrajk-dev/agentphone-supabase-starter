import express from 'express';
import { sendFollowupSms } from '../lib/agentphone.js';
import { verifyAgentPhoneSignature } from '../lib/hmac.js';
import { formatSupabaseError, supabase } from '../lib/supabase.js';

const router = express.Router();

const DELIVERY_EVENT_STATUS = {
  'agent.message_delivered': 'delivered',
  'agent.message_read': 'read',
  'agent.message_failed': 'failed',
};

const MESSAGING_CHANNELS = ['sms', 'imessage', 'whatsapp', 'mms', 'rcs'];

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

export async function findMessagingLog(data, phoneNumber) {
  const byConv = await findLogByCallId(data?.conversationId);
  if (byConv) return byConv;

  const byMsg = await findLogByCallId(data?.messageId);
  if (byMsg) return byMsg;

  if (!phoneNumber) return null;
  const { data: byPhone } = await supabase
    .from('agent_logs')
    .select('*')
    .in('channel', MESSAGING_CHANNELS)
    .eq('to_number', phoneNumber)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return byPhone || null;
}

export function appendEventTimeline(existing, event, status, payload, extraFields = {}) {
  const base = Array.isArray(existing?.raw_payload?._timeline)
    ? [...existing.raw_payload._timeline]
    : existing
      ? [{ event: existing.event_type, status: existing.status, at: existing.created_at }]
      : [];

  base.push({
    event,
    status,
    at: payload?.timestamp || new Date().toISOString(),
  });

  return { ...payload, ...extraFields, _timeline: base };
}

export function mergeTranscript(existingTranscript, incomingTurns) {
  const existing = Array.isArray(existingTranscript) ? existingTranscript : [];
  const incoming = Array.isArray(incomingTurns) ? incomingTurns : [];
  if (existing.length === 0) return incoming.length > 0 ? [...incoming] : null;
  if (incoming.length === 0) return [...existing];

  // Find longest suffix of existing matching prefix of incoming so recentHistory never duplicates turns.
  const maxOverlap = Math.min(existing.length, incoming.length);
  let overlap = 0;
  for (let k = maxOverlap; k >= 1; k -= 1) {
    let matches = true;
    for (let i = 0; i < k; i += 1) {
      const a = existing[existing.length - k + i];
      const b = incoming[i];
      if (!a || !b || a.role !== b.role || a.content !== b.content) {
        matches = false;
        break;
      }
    }
    if (matches) {
      overlap = k;
      break;
    }
  }

  return [...existing, ...incoming.slice(overlap)];
}

function mapRecentHistory(recentHistory) {
  if (!Array.isArray(recentHistory)) return null;
  return recentHistory.map((item) => ({
    role: item.direction === 'outbound' ? 'agent' : 'user',
    content: item.content || '',
  }));
}

async function handleDeliveryStatusEvent(event, channel, data, payload) {
  const nextStatus = DELIVERY_EVENT_STATUS[event];
  const messageId = data.messageId || null;
  const recipientNumber = data.to || data.from || null;
  const existing = await findMessagingLog(data, recipientNumber);

  // Per AgentPhone docs: reports can arrive out of order and a later "failed" always wins.
  let resolvedStatus = nextStatus;
  if (existing) {
    if (existing.status === 'failed') resolvedStatus = 'failed';
    else if (existing.status === 'read' && nextStatus === 'delivered') resolvedStatus = 'read';
  }

  const failureNote =
    nextStatus === 'failed'
      ? data.failureReason || (data.code ? `Delivery failed (${data.code})` : 'Delivery failed')
      : null;

  if (existing) {
    const { error } = await supabase
      .from('agent_logs')
      .update({
        call_id: data.conversationId || existing.call_id,
        event_type: event,
        status: resolvedStatus,
        hmac_verified: true,
        summary: failureNote || existing.summary,
        raw_payload: appendEventTimeline(existing, event, resolvedStatus, payload),
      })
      .eq('id', existing.id);
    if (error) throw error;
    return { action: `updated_${resolvedStatus}`, messageId };
  }

  const { error } = await supabase.from('agent_logs').insert({
    call_id: data.conversationId || messageId || null,
    channel,
    direction: 'outbound',
    to_number: recipientNumber,
    event_type: event,
    status: resolvedStatus,
    hmac_verified: true,
    summary: failureNote || `Outbound ${channel} ${resolvedStatus}`,
    raw_payload: appendEventTimeline(null, event, resolvedStatus, payload),
  });
  if (error) throw error;
  return { action: `inserted_${resolvedStatus}`, messageId };
}

/**
 * Persists all 9 verified AgentPhone webhook events to Supabase.
 */
async function handleAgentPhoneEvent(payload) {
  const event = payload?.event || 'unknown';
  const channel = payload?.channel || 'voice';
  const data = payload?.data || {};
  const callId = data.callId || data.call_id || null;

  if (event === 'agent.call_started') {
    const startSummary = 'Call connected — conversation in progress...';
    const startObjective = payload?.objective || data.objective || null;
    const existing = await findLogByCallId(callId);
    if (existing) {
      if (existing.status === 'completed' || existing.status === 'failed') {
        return { action: 'ignored_late_call_started', callId };
      }
      const nextPayload = appendEventTimeline(
        existing,
        event,
        'in_progress',
        payload,
        existing.raw_payload?.autoFollowupSms ? { autoFollowupSms: true } : {}
      );
      const { error } = await supabase
        .from('agent_logs')
        .update({
          event_type: event,
          status: 'in_progress',
          objective: startObjective || existing.objective,
          summary: startSummary,
          hmac_verified: true,
          raw_payload: nextPayload,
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
      objective: startObjective,
      event_type: event,
      status: 'in_progress',
      hmac_verified: true,
      summary: startSummary,
      raw_payload: appendEventTimeline(null, event, 'in_progress', payload),
    });
    if (error) throw error;
    return { action: 'inserted_in_progress', callId };
  }

  if (event === 'agent.call_ended') {
    const status = data.status || 'completed';
    const failureDetail =
      data.failureReason || data.disconnectionReason || data.endReason || data.error || null;
    const summary =
      data.summary ||
      (status === 'failed'
        ? failureDetail
          ? `Call failed: ${failureDetail}`
          : 'Call failed.'
        : 'Call completed.');
    const transcript = Array.isArray(data.transcript) ? data.transcript : null;
    const recipientNumber = data.direction === 'inbound' ? data.from : data.to || data.from;
    const existing = await findLogByCallId(callId);

    const shouldFollowup =
      Boolean(existing?.raw_payload?.autoFollowupSms || payload?.autoFollowupSms) &&
      status !== 'failed' &&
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
          raw_payload: appendEventTimeline(existing, event, status, payload),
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
      raw_payload: appendEventTimeline(null, event, status, payload),
    });
    if (error) throw error;
    return { action: 'inserted_call_ended', callId, followupSent };
  }

  if (DELIVERY_EVENT_STATUS[event]) {
    return handleDeliveryStatusEvent(event, channel, data, payload);
  }

  if (event === 'agent.reaction') {
    const sender = data.fromNumber || data.from || null;
    const existing = await findMessagingLog(data, sender);
    const reactionSummary = `Reaction "${data.reactionType || 'tapback'}" to message`;
    if (existing) {
      const { error } = await supabase
        .from('agent_logs')
        .update({
          event_type: event,
          status: 'received',
          hmac_verified: true,
          summary: reactionSummary,
          raw_payload: appendEventTimeline(existing, event, 'received', payload),
        })
        .eq('id', existing.id);
      if (error) throw error;
      return { action: 'updated_reaction', event };
    }

    const { error } = await supabase.from('agent_logs').insert({
      call_id: data.conversationId || data.messageId || null,
      channel,
      direction: data.direction || 'inbound',
      to_number: sender,
      objective: data.messageBody || null,
      event_type: event,
      status: 'received',
      hmac_verified: true,
      summary: reactionSummary,
      raw_payload: appendEventTimeline(null, event, 'received', payload),
    });
    if (error) throw error;
    return { action: 'inserted_reaction', event };
  }

  if (event === 'agent.contact_shared') {
    const contactName =
      data.displayName || [data.firstName, data.lastName].filter(Boolean).join(' ') || 'Contact';
    const { error } = await supabase.from('agent_logs').insert({
      call_id: data.numberId || null,
      channel: channel || 'imessage',
      direction: 'inbound',
      to_number: data.address || null,
      event_type: event,
      status: 'received',
      hmac_verified: true,
      summary: `Contact shared: ${contactName}`,
      raw_payload: appendEventTimeline(null, event, 'received', payload),
    });
    if (error) throw error;
    return { action: 'inserted_contact_shared', event };
  }

  if (event === 'number.released') {
    const { error } = await supabase.from('agent_logs').insert({
      call_id: data.numberId || null,
      channel: 'system',
      direction: 'inbound',
      to_number: data.phoneNumber || null,
      event_type: event,
      status: 'released',
      hmac_verified: true,
      summary: `Number ${data.phoneNumber || ''} released (${data.reason || 'expired'})`.trim(),
      raw_payload: appendEventTimeline(null, event, 'released', payload),
    });
    if (error) throw error;
    return { action: 'inserted_number_released', event };
  }

  // Default: agent.message (SMS, MMS, iMessage, RCS, WhatsApp, or voice turn)
  const messageText = data.message || data.body || data.text || data.transcript || null;
  const history = mapRecentHistory(payload?.recentHistory);
  const newTurn = messageText
    ? [{ role: data.direction === 'outbound' ? 'agent' : 'user', content: messageText }]
    : [];
  const transcriptTurn = mergeTranscript(history, newTurn);
  const counterparty = data.direction === 'outbound' ? data.to || data.from : data.from || data.to;
  const summaryText = messageText ? `${channel.toUpperCase()}: ${messageText.slice(0, 140)}` : event;

  const msgStatus = data.direction === 'outbound' ? 'sent' : 'received';

  if (channel !== 'voice') {
    const existing = await findMessagingLog(data, counterparty);
    if (existing) {
      const mergedTranscript = mergeTranscript(existing.transcript, transcriptTurn);
      const { error } = await supabase
        .from('agent_logs')
        .update({
          call_id: data.conversationId || existing.call_id,
          event_type: event,
          status: msgStatus,
          hmac_verified: true,
          summary: summaryText,
          transcript: mergedTranscript,
          raw_payload: appendEventTimeline(existing, event, msgStatus, payload),
        })
        .eq('id', existing.id);
      if (error) throw error;
      return { action: 'updated_message_thread', event };
    }
  }

  const { error } = await supabase.from('agent_logs').insert({
    call_id: callId || data.conversationId || data.messageId || data.id || null,
    channel,
    direction: data.direction || 'inbound',
    to_number: counterparty || null,
    objective: messageText,
    event_type: event,
    status: msgStatus,
    hmac_verified: true,
    summary: summaryText,
    transcript: transcriptTurn,
    raw_payload: appendEventTimeline(null, event, msgStatus, payload),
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
