# Music Bank — Audiomack + Cleared Library

TIKCAST LIVE no longer requires **TikTok Login Kit** for music. LIVE-safe paths:

| Provider | How it works |
|----------|----------------|
| **Audiomack** | OAuth → licensed playlists → CDN stream URLs → pads → Web OBS |
| **Cleared Library** | No OAuth — curated/ingested tracks with `is_cleared_for_live` (e.g. YouTube Audio Library files you host) |

**Blocked for LIVE:** Spotify, iTunes, Apple Music, YouTube Music, TikTok personal libraries.

## Cleared Library ingest

1. Export tracks from [YouTube Audio Library](https://studio.youtube.com/channel/UC.../music) or your own cleared MP3s.
2. Upload MP3s to Supabase Storage or your CDN.
3. Edit `docs/cleared-library-catalog.json` with `title`, `artist`, `stream_url`.
4. Set `MUSIC_INGEST_SECRET` on the server (optional).
5. Run:

```bash
MUSIC_ENGINE_URL=https://tikcast.cloud/engines/music \
MUSIC_INGEST_SECRET=your-secret \
node scripts/ingest-cleared-library.js
```

Or connect in **Command Center → Music Bank → Connect Cleared Library** to seed the default demo catalog.

## Audiomack

Redirect URI: `https://tikcast.cloud/api/auth/audiomack/callback`

Env: `AUDIOMACK_CLIENT_ID`, `AUDIOMACK_CLIENT_SECRET`, `AUDIOMACK_REDIRECT_URI`

## Supabase schema

Production may still be on the **pre–safe_music_bank** schema (no `provider` / `music_pads` columns). The music-engine auto-maps **Audiomack → `artlist`** and **Cleared Library → `uppbeat`** in `music_providers` until you run:

```bash
# valid SUPABASE_DB_URL or pooler URL required
node scripts/apply-cleared-library-migration.js
# or: supabase db push (after fixing config.toml)
```

Migrations: `20241118120000_safe_music_bank.sql` then `20241128120000_cleared_library.sql`.