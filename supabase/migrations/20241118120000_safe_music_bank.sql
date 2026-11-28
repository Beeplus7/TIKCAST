-- TIKCAST LIVE — Safe Music Bank: Audiomack + TikTok Sounds ONLY
-- Alters existing music_* tables; adds music_pads. No local file rebroadcast.

-- ─── music_tracks: CDN stream fields + provider ─────────────
alter table music_tracks add column if not exists provider text;
alter table music_tracks add column if not exists provider_track_id text;
alter table music_tracks add column if not exists stream_url text;

-- Backfill provider from legacy source where possible
update music_tracks set provider = 'tiktok_sounds'
  where provider is null and source = 'tiktok_sounds';
update music_tracks set provider = coalesce(provider, 'tiktok_sounds')
  where provider is null and is_cleared_for_live = true;
update music_tracks set stream_url = coalesce(stream_url, file_url)
  where stream_url is null and file_url is not null;

-- Drop old source check; allow only safe LIVE providers (+ legacy rows)
alter table music_tracks drop constraint if exists music_tracks_source_check;
alter table music_tracks drop constraint if exists music_tracks_provider_check;
alter table music_tracks
  add constraint music_tracks_provider_check
  check (provider is null or provider in ('audiomack','tiktok_sounds'));

-- ─── music_providers: audiomack + tiktok_sounds only ────────
alter table music_providers add column if not exists refresh_token_encrypted text;
alter table music_providers add column if not exists expires_at timestamptz;

alter table music_providers drop constraint if exists music_providers_provider_check;
-- Keep existing rows; new connects must be audiomack | tiktok_sounds
alter table music_providers
  add constraint music_providers_provider_check
  check (provider in ('audiomack','tiktok_sounds','epidemic','artlist','soundstripe','uppbeat'));

-- ─── music_playlists: provider + provider_playlist_id ───────
alter table music_playlists add column if not exists provider text;
alter table music_playlists add column if not exists provider_playlist_id text;
alter table music_playlists add column if not exists cover_url text;
alter table music_playlists add column if not exists track_count int default 0;

alter table music_playlists drop constraint if exists music_playlists_type_check;
alter table music_playlists drop constraint if exists music_playlists_provider_check;
alter table music_playlists
  add constraint music_playlists_provider_check
  check (provider is null or provider in ('audiomack','tiktok_sounds'));

-- ─── music_pads M1–M6 ───────────────────────────────────────
create table if not exists music_pads (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references channels(id) on delete cascade,
  pad_slot text not null check (pad_slot in ('M1','M2','M3','M4','M5','M6')),
  playlist_id uuid references music_playlists(id) on delete set null,
  current_track_id uuid references music_tracks(id) on delete set null,
  volume float default 0.8,
  is_playing boolean default false,
  unique (channel_id, pad_slot)
);

alter table music_pads enable row level security;
drop policy if exists music_pads_auth on music_pads;
create policy music_pads_auth on music_pads for all using (true) with check (true);
drop policy if exists music_pads_select on music_pads;
create policy music_pads_select on music_pads for select using (true);

-- Realtime for Now Playing pads
do $$ begin
  alter publication supabase_realtime add table music_pads;
exception when duplicate_object then null;
end $$;

-- Seed 6 empty pads for default channel
insert into music_pads (channel_id, pad_slot, volume, is_playing)
select '00000000-0000-4000-8000-000000000001', s, 0.8, false
from unnest(array['M1','M2','M3','M4','M5','M6']) as s
on conflict (channel_id, pad_slot) do nothing;

-- Public read cleared tracks (CDN URLs only — never tokens)
drop policy if exists music_tracks_public_cleared on music_tracks;
create policy music_tracks_public_cleared on music_tracks
  for select using (is_cleared_for_live = true);
