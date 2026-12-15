import express from 'express';
import { getAgentPhoneApi } from '../lib/agentphone.js';
import { formatSupabaseError, supabase } from '../lib/supabase.js';
import { appendEventTimeline } from './webhook.js';

const router = express.Router();

function normalizeSyncedCallStatus(rawStatus, fallbackStatus) {
  const value = String(rawStatus || '').toLowerCase();
  if (value === 'ended' || value === 'completed') return 'completed';
  if (value === 'in_progress' || value === 'active' || value === 'connected') return 'in_progress';
  if (value === 'failed' || value === 'error' || value === 'no_answer' || value === 'canceled') {
    return 'failed';
  }
  return rawStatus || fallbackStatus || 'queued';
}

router.get('/', async (_req, res) => {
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
    return res.status(500).json({ error: formatSupabaseError(err) });
  }
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.post('/:id/sync', async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_RE.test(String(id || ''))) {
      return res.status(400).json({ error: 'Invalid log ID format.' });
    }
    const { data: existing, error: fetchError } = await supabase
      .from('agent_logs')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) {
      return res.status(404).json({ error: 'Log entry not found.' });
    }

    if (existing.channel !== 'voice' || !existing.call_id) {
      return res.status(400).json({ error: 'Sync is only available for live voice calls with a call_id.' });
    }

    if (existing.call_id.startsWith('call_sim_')) {
      return res.status(400).json({ error: 'Simulated calls update automatically via local timers.' });
    }

    const encodedCallId = encodeURIComponent(existing.call_id);
    const callRes = await getAgentPhoneApi(`/v1/calls/${encodedCallId}`);
    if (!callRes.ok) {
      return res.status(callRes.status).json({
        error:
          callRes.data?.error?.message ||
          callRes.data?.message ||
          'Failed to fetch call status from AgentPhone.',
      });
    }

    const callObj = callRes.data?.data || callRes.data || {};
    const nextStatus = normalizeSyncedCallStatus(callObj.status, existing.status);

    let transcript = Array.isArray(callObj.transcript) ? callObj.transcript : existing.transcript;
    if (!Array.isArray(transcript) && nextStatus === 'completed') {
      const transcriptRes = await getAgentPhoneApi(`/v1/calls/${encodedCallId}/transcript`);
      if (transcriptRes.ok) {
        const items = transcriptRes.data?.transcript || transcriptRes.data?.data || transcriptRes.data;
        if (Array.isArray(items)) transcript = items;
      }
    }

    const failureDetail =
      callObj.failureReason || callObj.disconnectionReason || callObj.endReason || callObj.error || null;
    const nextSummary =
      callObj.summary ||
      (nextStatus === 'completed'
        ? 'Call completed (synced via AgentPhone API).'
        : nextStatus === 'failed'
          ? failureDetail
            ? `Call failed: ${failureDetail}`
            : 'Call failed (synced via AgentPhone API).'
          : nextStatus === 'in_progress'
            ? 'Call connected — conversation in progress...'
            : existing.summary);

    const nextRawPayload = appendEventTimeline(
      existing,
      'api.sync',
      nextStatus,
      { ...callObj, timestamp: new Date().toISOString() },
      existing.raw_payload?.autoFollowupSms ? { autoFollowupSms: true } : {}
    );

    const { data: updated, error: updateError } = await supabase
      .from('agent_logs')
      .update({
        status: nextStatus,
        summary: nextSummary,
        transcript,
        raw_payload: nextRawPayload,
      })
      .eq('id', existing.id)
      .select()
      .single();

    if (updateError) throw updateError;
    return res.json({ synced: true, log: updated });
  } catch (err) {
    console.error('POST /api/logs/:id/sync error:', err);
    return res.status(500).json({ error: formatSupabaseError(err) });
  }
});

export default router;
