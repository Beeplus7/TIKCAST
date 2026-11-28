-- Cleared library provider (Audiomack + uploaded YT Audio Library tracks)

alter table music_tracks drop constraint if exists music_tracks_provider_check;
alter table music_tracks
  add constraint music_tracks_provider_check
  check (provider is null or provider in ('audiomack','tiktok_sounds','cleared_library'));

alter table music_playlists drop constraint if exists music_playlists_provider_check;
alter table music_playlists
  add constraint music_playlists_provider_check
  check (provider is null or provider in ('audiomack','tiktok_sounds','cleared_library'));

alter table music_providers drop constraint if exists music_providers_provider_check;
alter table music_providers
  add constraint music_providers_provider_check
  check (provider in ('audiomack','tiktok_sounds','cleared_library','epidemic','artlist','soundstripe','uppbeat'));