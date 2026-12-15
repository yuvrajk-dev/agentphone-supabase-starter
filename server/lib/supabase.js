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
