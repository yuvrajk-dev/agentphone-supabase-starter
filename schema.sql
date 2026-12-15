create table if not exists public.agent_logs (
  id uuid default gen_random_uuid() primary key,
  call_id text,
  channel text not null default 'voice',
  direction text not null default 'outbound',
  to_number text,
  objective text,
  event_type text not null,
  status text not null default 'queued',
  hmac_verified boolean not null default false,
  summary text,
  transcript jsonb,
  followup_sms_sent boolean not null default false,
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_agent_logs_created_at
  on public.agent_logs (created_at desc);

create index if not exists idx_agent_logs_call_id
  on public.agent_logs (call_id)
  where call_id is not null;

alter table public.agent_logs enable row level security;
