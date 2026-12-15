import express from 'express';
import { formatSupabaseError, supabase } from '../lib/supabase.js';

const router = express.Router();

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

export default router;
