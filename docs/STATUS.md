# TIKCAST LIVE — Deploy / Verification Status

Last verified: **28 Nov 2026** (post ship: mixer · web-obs · music bank SQL · VPS deploy).

## Production (IONOS VPS)

| Item | Value |
|------|--------|
| Host | `87.106.103.43` (Ubuntu 24.04) |
| Path | `/var/www/tikcast` |
| Process manager | PM2 (`deploy/ecosystem.config.cjs`) |
| Reverse proxy | nginx + Let's Encrypt |

**Public URLs**

| Surface | URL |
|---------|-----|
| Home | https://tikcast.aikova.co.uk/ |
| Readiness | https://tikcast.aikova.co.uk/readiness |
| Command Center | https://tikcast.aikova.co.uk/command-center |
| Web OBS | https://tikcast.aikova.co.uk/web-obs |
| DJ20 Mixer | https://tikcast.aikova.co.uk/mixer |
| Live test | https://tikcast.aikova.co.uk/live-test |
| Engines | `…/engines/{music,shop,obs,gateway}/` |

Deploy from laptop:

```bash
export SSHPASS='…'   # prefer SSH key; rotate password after first password login
./scripts/deploy-vps.sh
```

**tikcast.cloud** → `87.106.103.43` · Let’s Encrypt cert active (renew via certbot timer). Optional `www` after DNS A record.

## Supabase

- **Project:** `soiybpixcgeyfucgnkmh` (production dashboard keys in VPS `apps/dashboard/.env.local` — not in git).
- **Migrations shipped:** `web_obs`, `safe_music_bank` (+ combined SQL in `docs/`).
- **Edge functions (repo):** `health-score`, `auto-clip`, `moderation`, `rights-check`, `get-music-token`, `get-livekit-token`.

## Local dev

| Surface | URL |
|---------|-----|
| Dashboard | http://localhost:3005 |
| Command Center | http://localhost:3005/command-center |
| Mixer | http://localhost:3005/mixer |
| API Gateway | http://localhost:3010/api/health |
| OBS Controller | http://localhost:3011/health |
| Music engine | http://localhost:3003 |

```bash
cp .env.example .env
npm run install:all
./scripts/start-studio.sh
```

## Open items (ops)

1. **LiveKit** — set `LIVEKIT_*` + `NEXT_PUBLIC_LIVEKIT_URL` on VPS for Web OBS publish / egress.
2. **TikTok RTMP** — `TIKTOK_RTMP_URL` + `TIKTOK_STREAM_KEY` in secrets for go-live.
3. **Music** — Audiomack OAuth on VPS; Cleared Library via `docs/cleared-library-catalog.json` + optional `MUSIC_INGEST_SECRET`.
4. **TikTok Live API** — comment/moderation stubs in `integrations/tiktok-live-api/` (post-RTMP).

## Smoke checklist (production)

- [ ] `/`, `/readiness`, `/command-center`, `/mixer`, `/web-obs` → HTTP 200
- [ ] `/engines/music/health` (or equivalent) → OK
- [ ] Mixer → Music Bank connect (no “run safe-music-bank SQL” error)
- [ ] `/api/livekit/token` POST with auth → token when LiveKit keys set