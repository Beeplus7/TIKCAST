-- Per-channel stream destinations (TikTok RTMP) — set from Command Center, not VPS .env

create table if not exists channel_stream_destinations (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references channels(id) on delete cascade,
  platform text not null default 'tiktok' check (platform in ('tiktok')),
  rtmp_url text not null default '',
  stream_key_encrypted text,
  label text default 'TikTok LIVE',
  updated_at timestamptz not null default now(),
  unique (channel_id, platform)
);

create index if not exists idx_channel_stream_dest_channel
  on channel_stream_destinations (channel_id, platform);

alter table channel_stream_destinations enable row level security;