import { createClient } from '@supabase/supabase-js';

export const SUPABASE_KEY =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!process.env.SUPABASE_URL || !SUPABASE_KEY) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_SECRET_KEY in server/.env (see server/.env.example)'
  );
  process.exit(1);
}

export const supabase = createClient(process.env.SUPABASE_URL, SUPABASE_KEY);

/**
 * Turns raw Cloudflare HTML error pages (e.g., Error 1016 while Supabase pauses/wakes)
 * into a clean, single-line message for API responses and UI banners.
 */
export function formatSupabaseError(err) {
  const msg = String(err?.message || err || 'Database request failed').trim();

  if (/origin dns error|1016|project paused/i.test(msg)) {
    return 'Supabase project is paused or waking up. Unpause it in Supabase and retry.';
  }

  if (/<!doctype|<html/i.test(msg)) {
    return 'Supabase is temporarily unreachable (received upstream HTML error).';
  }

  if (/fetch failed|enotfound|econnrefused|etimedout/i.test(msg)) {
    return 'Supabase is unreachable or paused. Unpause your project in Supabase and retry.';
  }

  return msg.length > 220 ? `${msg.slice(0, 220)}...` : msg;
}
