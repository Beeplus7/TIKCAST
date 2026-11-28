-- Paste into Supabase SQL Editor for project soiybpixcgeyfucgnkmh
-- Creates web_obs_sessions for Web OBS studio

create table if not exists web_obs_sessions (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references channels(id) on delete cascade,
  mode text not null default 'web' check (mode in ('web','desktop','auto')),
  status text not null default 'idle' check (status in ('idle','live','error')),
  whip_url text,
  room_name text,
  egress_id text,
  error_message text,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz default now()
);

create index if not exists web_obs_sessions_channel_idx on web_obs_sessions (channel_id, created_at desc);

alter table web_obs_sessions enable row level security;

drop policy if exists "web_obs_sessions_select" on web_obs_sessions;
create policy "web_obs_sessions_select" on web_obs_sessions for select using (true);

drop policy if exists "web_obs_sessions_insert" on web_obs_sessions;
create policy "web_obs_sessions_insert" on web_obs_sessions for insert with check (true);

drop policy if exists "web_obs_sessions_update" on web_obs_sessions;
create policy "web_obs_sessions_update" on web_obs_sessions for update using (true);
