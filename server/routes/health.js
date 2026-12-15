import express from 'express';
import { SUPABASE_KEY, formatSupabaseError, supabase } from '../lib/supabase.js';

const router = express.Router();

router.get('/', async (_req, res) => {
  try {
    const { error } = await supabase
      .from('agent_logs')
      .select('id', { count: 'exact', head: true });

    if (error) {
      return res.status(500).json({
        ok: false,
        supabaseConnected: false,
        error: formatSupabaseError(error),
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
        webhookRegistered: String(process.env.AGENTPHONE_WEBHOOK_SECRET || '').startsWith('whsec_'),
      },
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      supabaseConnected: false,
      error: formatSupabaseError(err),
    });
  }
});

export default router;
