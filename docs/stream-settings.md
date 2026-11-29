# Studio stream settings (TikTok RTMP)

Enterprise channels configure TikTok LIVE in **Command Center → Studio settings** (or click the **RTMP** chip). Credentials are stored encrypted in `channel_stream_destinations` — no VPS SSH.

## One-time database setup

In Supabase SQL editor, run `supabase/migrations/20241129120000_channel_stream_destinations.sql`.

## Environment (server)

| Variable | Purpose |
|----------|---------|
| `SUPABASE_SERVICE_ROLE_KEY` | Dashboard API encrypts/saves keys |
| `STREAM_SETTINGS_KEY` | Optional; defaults to `MUSIC_ENCRYPTION_KEY` |
| `STUDIO_SETTINGS_SECRET` | If set, PUT requires header `x-studio-settings-secret` |

`TIKTOK_RTMP_*` in `.env` remains a **fallback** only when no DB row exists.

## Operator flow

1. TikTok app → LIVE → copy **Server URL** + **Stream key**
2. Command Center → **Studio settings**
3. Paste URL + key → **Save TikTok RTMP**
4. RTMP chip → **READY** when OBS WebSocket is up (desktop) or for Web OBS egress