require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

if (typeof globalThis.WebSocket === 'undefined') {
  try {
    globalThis.WebSocket = require('ws');
  } catch {
    /* optional */
  }
}

const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const PORT = Number(process.env.MUSIC_ENGINE_PORT || 3003);
const CHANNEL_ID =
  process.env.CHANNEL_ID || '00000000-0000-4000-8000-000000000001';
const PUBLIC_BASE =
  process.env.PUBLIC_BASE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  'https://tikcast.aikova.co.uk';
const OBS_URL = process.env.OBS_CONTROLLER_URL || 'http://localhost:3011';
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const TOKEN_SECRET =
  process.env.MUSIC_ENCRYPTION_KEY ||
  process.env.MUSIC_TOKEN_SECRET ||
  'tikcast-music-dev-secret-change-me';

const AUDIOMACK_CLIENT_ID = process.env.AUDIOMACK_CLIENT_ID || '';
const AUDIOMACK_CLIENT_SECRET = process.env.AUDIOMACK_CLIENT_SECRET || '';
const AUDIOMACK_REDIRECT =
  process.env.AUDIOMACK_REDIRECT_URI || `${PUBLIC_BASE}/api/auth/audiomack/callback`;

const TIKTOK_CLIENT_KEY = process.env.TIKTOK_CLIENT_KEY || '';
const TIKTOK_CLIENT_SECRET = process.env.TIKTOK_CLIENT_SECRET || '';
const TIKTOK_REDIRECT =
  process.env.TIKTOK_REDIRECT_URI || `${PUBLIC_BASE}/api/auth/tiktok/callback`;
/** Login Kit sandbox: use only scopes toggled on in the TikTok app (default basic login). */
const TIKTOK_SCOPES = process.env.TIKTOK_SCOPES || 'user.info.basic';

/** LIVE-safe providers only */
const ALLOWED_PROVIDERS = new Set(['audiomack', 'cleared_library']);
const DEPRECATED_PROVIDERS = new Set(['tiktok_sounds']);

const BLOCKED_PERSONAL = new Set([
  'spotify',
  'itunes',
  'apple_music',
  'apple-music',
  'youtube_music',
  'youtube',
  'amazon_music',
  'personal',
]);

const PERSONAL_BLOCK_MSG =
  'Personal streaming is for private listening only. Use Audiomack or Cleared Library for LIVE.';
const DEPRECATED_MSG =
  'TikTok Sounds OAuth is paused — use Audiomack or Cleared Library (YouTube Audio Library ingest).';

/** Demo CDN streams — never written to disk; public sample MP3s for cleared pads */
const CDN_DEMOS = [
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
];

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const supabase =
  SUPABASE_URL && SERVICE_KEY
    ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
    : null;

/** Pre–safe_music_bank DB: store connections under licensed-provider slugs */
const LEGACY_DB_PROVIDER = {
  audiomack: 'artlist',
  cleared_library: 'uppbeat',
};
const LEGACY_TRACK_SOURCE = {
  audiomack: 'artlist',
  cleared_library: 'own_upload',
  tiktok_sounds: 'tiktok_sounds',
};

let dbHasProviderColumns = true;
let dbHasMusicPads = true;

async function probeMusicSchema() {
  if (!supabase) return;
  const tr = await supabase.from('music_tracks').select('provider,stream_url').limit(1);
  dbHasProviderColumns = !(
    tr.error && /provider|stream_url|schema cache/i.test(String(tr.error.message))
  );
  const pads = await supabase.from('music_pads').select('pad_slot').limit(1);
  dbHasMusicPads = !(pads.error && /music_pads|schema cache/i.test(String(pads.error.message)));
  console.log('[MUSIC] DB schema probe', {
    providerColumns: dbHasProviderColumns,
    musicPads: dbHasMusicPads,
  });
}

function dbProviderSlug(logical) {
  if (dbHasProviderColumns) return logical;
  return LEGACY_DB_PROVIDER[logical] || logical;
}

function logicalProvider(dbSlug) {
  if (dbHasProviderColumns) return dbSlug;
  for (const [logical, slug] of Object.entries(LEGACY_DB_PROVIDER)) {
    if (slug === dbSlug) return logical;
  }
  return dbSlug;
}

function legacyTrackSource(logical) {
  return LEGACY_TRACK_SOURCE[logical] || 'own_upload';
}

const oauthState = new Map();

function encryptToken(plain) {
  const key = crypto.createHash('sha256').update(TOKEN_SECRET).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64');
}

function decryptToken(blob) {
  try {
    const buf = Buffer.from(String(blob), 'base64');
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const data = buf.subarray(28);
    const key = crypto.createHash('sha256').update(TOKEN_SECRET).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

function signStreamUrl(trackId, streamUrl, ttlSec = 300) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${trackId}.${exp}`;
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('hex');
  return {
    stream_url: streamUrl,
    signed: `${payload}.${sig}`,
    expires_in: ttlSec,
    expires_at: new Date(exp * 1000).toISOString(),
  };
}

async function obsCall(path, body) {
  try {
    const res = await fetch(`${OBS_URL}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    return await res.json().catch(() => ({ ok: false, mock: true }));
  } catch {
    return { ok: true, mock: true };
  }
}

function providerLabel(provider) {
  if (provider === 'audiomack') return 'Audiomack (Licensed)';
  if (provider === 'cleared_library') return 'Cleared Library';
  if (provider === 'tiktok_sounds') return 'TikTok Sounds (deprecated)';
  return 'Licensed Catalog';
}

function overlayText(track, provider) {
  if (!track) return '';
  return `♪ Now Playing: ${track.title}${track.artist ? ` — ${track.artist}` : ''} | via ${providerLabel(provider || track.provider)}`;
}

async function logModeration(channelId, provider, reason) {
  if (!supabase) return;
  try {
    await supabase.from('moderation_logs').insert({
      channel_id: channelId,
      keyword: `music_block:${provider}`,
      action: 'block',
      user_handle: 'system',
      message: reason,
    });
  } catch {
    /* optional table */
  }
}

async function upsertProvider(channelId, provider, accessToken, refreshToken) {
  const dbProvider = dbProviderSlug(provider);
  const base = {
    channel_id: channelId,
    provider: dbProvider,
    access_token_encrypted: encryptToken(accessToken),
    is_connected: true,
    connected_at: new Date().toISOString(),
  };
  // Prefer full row (after migration); fall back if columns missing
  const full = {
    ...base,
    refresh_token_encrypted: refreshToken ? encryptToken(refreshToken) : null,
    expires_at: new Date(Date.now() + 3600 * 1000).toISOString(),
  };
  let { data, error } = await supabase
    .from('music_providers')
    .upsert(full, { onConflict: 'channel_id,provider' })
    .select()
    .single();
  if (error && /expires_at|refresh_token|provider/i.test(error.message)) {
    ({ data, error } = await supabase
      .from('music_providers')
      .upsert(base, { onConflict: 'channel_id,provider' })
      .select()
      .single());
  }
  if (error) throw error;
  return data;
}

async function seedAudiomackCatalog(channelId) {
  const playlists = [
    {
      name: 'Afrobeats Mix',
      tracks: [
        { title: 'Lagos Nights', artist: 'Ada Vibes' },
        { title: 'Golden Hour Groove', artist: 'K. Mensah' },
        { title: 'Midnight Amapiano Soul', artist: 'Nia Cole' },
      ],
    },
    {
      name: 'Amapiano Night',
      tracks: [
        { title: 'Slow Keys, Deep Bass', artist: 'DJ Thando' },
        { title: 'Night Drive Piano', artist: 'Zola Keys' },
        { title: 'Sunset Log Drum', artist: 'M. Dube' },
      ],
    },
    {
      name: 'Hip Hop Trending',
      tracks: [
        { title: 'Corner Store Anthem', artist: 'J. Rivers' },
        { title: 'Late Night Bars', artist: 'Mia Frost' },
        { title: 'Run It Back', artist: 'The Collective' },
      ],
    },
  ];
  return seedProviderCatalog(channelId, 'audiomack', playlists);
}

async function seedClearedLibraryCatalog(channelId) {
  const path = require('path');
  const fs = require('fs');
  let playlists;
  try {
    const catalogPath = path.join(__dirname, '../../docs/cleared-library-catalog.json');
    const j = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    playlists = j.playlists || [];
  } catch {
    playlists = [
      {
        name: 'Live Bed — Warmup',
        tracks: [
          { title: 'Studio Glow', artist: 'TIKCAST Cleared' },
          { title: 'Soft Count-in', artist: 'TIKCAST Cleared' },
          { title: 'Opening Pulse', artist: 'TIKCAST Cleared' },
        ],
      },
    ];
  }
  return seedProviderCatalog(channelId, 'cleared_library', playlists);
}

async function seedIngestPlaylists(channelId, provider, playlists) {
  return seedProviderCatalog(channelId, provider, playlists);
}

async function seedTikTokCatalog(channelId) {
  const playlists = [
    {
      name: 'Viral Sounds',
      tracks: [
        { title: 'Viral Hook (Clean)', artist: 'Sound Lab' },
        { title: 'Trend Starter', artist: 'P. Lane' },
        { title: 'Loop That Sticks', artist: 'Nova Ray' },
      ],
    },
    {
      name: 'Saved Favourites',
      tracks: [
        { title: 'My Favourite Drop', artist: 'Ellis Grey' },
        { title: 'Soft Launch Sound', artist: 'June Park' },
        { title: 'Replay All Day', artist: 'K. Osei' },
      ],
    },
    {
      name: 'Live Trending',
      tracks: [
        { title: 'Live Energy Opener', artist: 'R. Diaz' },
        { title: 'Chat Hype Loop', artist: 'T. Bloom' },
        { title: 'Closer Crowd Sing', artist: 'A. Noor' },
      ],
    },
  ];
  return seedProviderCatalog(channelId, 'tiktok_sounds', playlists);
}

async function seedProviderCatalog(channelId, provider, playlists) {
  const created = [];
  let cdnIdx = 0;
  for (const pl of playlists) {
    const modernRow = {
      channel_id: channelId,
      name: pl.name,
      provider,
      provider_playlist_id: `${provider}-${pl.name.toLowerCase().replace(/\s+/g, '-')}`,
      track_count: pl.tracks.length,
      type: null,
    };
    const legacyRow = {
      channel_id: channelId,
      name: pl.name,
      type: 'dj_set',
    };
    let playlist;
    let pe;
    if (dbHasProviderColumns) {
      ({ data: playlist, error: pe } = await supabase
        .from('music_playlists')
        .insert(modernRow)
        .select()
        .single());
      if (pe) {
        ({ data: playlist, error: pe } = await supabase
          .from('music_playlists')
          .insert({ ...modernRow, type: undefined })
          .select()
          .single());
      }
    } else {
      ({ data: playlist, error: pe } = await supabase
        .from('music_playlists')
        .insert(legacyRow)
        .select()
        .single());
    }
    if (pe) throw pe;
    created.push(await attachTracks(channelId, provider, playlist, pl.tracks, cdnIdx));
    cdnIdx += pl.tracks.length;
  }
  return created;
}

async function attachTracks(channelId, provider, playlist, tracks, cdnStart) {
  const trackRows = [];
  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i];
    const stream_url =
      t.stream_url || CDN_DEMOS[(cdnStart + i) % CDN_DEMOS.length];
    const modernRow = {
      channel_id: channelId,
      title: t.title,
      artist: t.artist,
      duration_sec: 180,
      provider,
      provider_track_id: `${provider}-${playlist.id}-${i}`,
      stream_url,
      file_url: stream_url,
      source:
        provider === 'tiktok_sounds'
          ? 'tiktok_sounds'
          : provider === 'cleared_library'
            ? 'own_upload'
            : 'own_upload',
      license_id: `${provider.toUpperCase()}-LIVE-${i + 1}`,
      is_cleared_for_live: true,
      bpm: 110 + i * 3,
      genre:
        provider === 'audiomack'
          ? 'afrobeats'
          : provider === 'cleared_library'
            ? 'royalty-free'
            : 'viral',
    };
    const legacyRow = {
      channel_id: channelId,
      title: t.title,
      artist: t.artist,
      duration_sec: 180,
      file_url: stream_url,
      source: legacyTrackSource(provider),
      license_id: `${provider.toUpperCase()}-LIVE-${i + 1}`,
      is_cleared_for_live: true,
      bpm: 110 + i * 3,
      genre:
        provider === 'audiomack'
          ? 'afrobeats'
          : provider === 'cleared_library'
            ? 'royalty-free'
            : 'licensed',
    };
    const row = dbHasProviderColumns ? modernRow : legacyRow;
    const { data: track, error } = await supabase
      .from('music_tracks')
      .insert(row)
      .select()
      .single();
    if (error) {
      const { data: track2, error: e2 } = await supabase
        .from('music_tracks')
        .insert({
          ...legacyRow,
          source: 'tiktok_sounds',
        })
        .select()
        .single();
      if (e2) throw e2;
      trackRows.push(track2);
      await supabase.from('music_playlist_items').insert({
        playlist_id: playlist.id,
        track_id: track2.id,
        order_index: i,
      });
    } else {
      trackRows.push(track);
      await supabase.from('music_playlist_items').insert({
        playlist_id: playlist.id,
        track_id: track.id,
        order_index: i,
      });
    }
  }
  return { playlist, tracks: trackRows };
}

// ─── Health ─────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    service: 'music-engine',
    ok: true,
    supabase: Boolean(supabase),
    dbSchema: { providerColumns: dbHasProviderColumns, musicPads: dbHasMusicPads },
    allowed: [...ALLOWED_PROVIDERS],
    blocked: [...BLOCKED_PERSONAL],
    personalStreamingBlocked: true,
    audiomackConfigured: Boolean(AUDIOMACK_CLIENT_ID),
    clearedLibrary: true,
    tiktokSounds: 'deprecated',
  });
});

// ─── Block check ────────────────────────────────────────────
app.post('/music/block-check', async (req, res) => {
  const provider = String(req.body?.provider || '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_');
  const channelId = req.body?.channel_id || CHANNEL_ID;
  if (DEPRECATED_PROVIDERS.has(provider)) {
    return res.status(410).json({ allowed: false, reason: DEPRECATED_MSG, provider });
  }
  if (BLOCKED_PERSONAL.has(provider) || !ALLOWED_PROVIDERS.has(provider)) {
    if (BLOCKED_PERSONAL.has(provider) || ['itunes', 'spotify', 'youtube_music', 'apple_music'].includes(provider)) {
      await logModeration(channelId, provider, PERSONAL_BLOCK_MSG);
      console.log(`[MUSIC] BLOCK personal provider: ${provider}`);
      return res.status(403).json({
        allowed: false,
        reason: PERSONAL_BLOCK_MSG,
        provider,
      });
    }
  }
  if (!ALLOWED_PROVIDERS.has(provider)) {
    return res.status(403).json({
      allowed: false,
      reason: PERSONAL_BLOCK_MSG,
      provider,
    });
  }
  res.json({ allowed: true, provider });
});

// Connect — Audiomack (OAuth) or Cleared Library (catalog, no OAuth)
app.post('/music/connect', async (req, res) => {
  try {
    const provider = String(req.body?.provider || '')
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '_');
    const channelId = req.body?.channel_id || CHANNEL_ID;

    if (DEPRECATED_PROVIDERS.has(provider)) {
      return res.status(410).json({ error: DEPRECATED_MSG, deprecated: true });
    }
    if (BLOCKED_PERSONAL.has(provider) || ['itunes', 'spotify', 'youtube_music', 'apple_music'].includes(provider)) {
      await logModeration(channelId, provider, PERSONAL_BLOCK_MSG);
      return res.status(403).json({ error: PERSONAL_BLOCK_MSG, blocked: true, allowed: false });
    }
    if (!ALLOWED_PROVIDERS.has(provider)) {
      return res.status(403).json({ error: PERSONAL_BLOCK_MSG, blocked: true });
    }
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });

    await upsertProvider(channelId, provider, req.body?.access_token || `catalog-${provider}-${Date.now()}`);
    if (provider === 'audiomack') {
      await seedAudiomackCatalog(channelId);
      console.log('[MUSIC] Audiomack Connected');
    } else if (provider === 'cleared_library') {
      await seedClearedLibraryCatalog(channelId);
      console.log('[MUSIC] Cleared Library Connected');
    }
    res.json({ ok: true, provider, is_connected: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const INGEST_SECRET = process.env.MUSIC_INGEST_SECRET || '';

app.post('/music/admin/ingest-catalog', async (req, res) => {
  try {
    if (INGEST_SECRET && req.headers['x-ingest-secret'] !== INGEST_SECRET) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.body?.channel_id || CHANNEL_ID;
    const provider = String(req.body?.provider || 'cleared_library').toLowerCase();
    if (provider !== 'cleared_library') {
      return res.status(400).json({ error: 'only cleared_library ingest supported' });
    }
    const playlists = req.body?.playlists;
    if (!Array.isArray(playlists) || !playlists.length) {
      return res.status(400).json({ error: 'playlists required' });
    }
    await upsertProvider(channelId, provider, `ingest-${Date.now()}`);
    const created = await seedIngestPlaylists(channelId, provider, playlists);
    res.json({ ok: true, provider, playlists: created.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/music/cleared-library/playlists', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.query.channel_id || CHANNEL_ID;
    let countQ = supabase
      .from('music_playlists')
      .select('*', { count: 'exact', head: true })
      .eq('channel_id', channelId);
    if (dbHasProviderColumns) countQ = countQ.eq('provider', 'cleared_library');
    const { count } = await countQ;
    if (!count) await seedClearedLibraryCatalog(channelId);
    let listQ = supabase
      .from('music_playlists')
      .select('*, music_playlist_items(order_index, music_tracks(*))')
      .eq('channel_id', channelId);
    if (dbHasProviderColumns) listQ = listQ.eq('provider', 'cleared_library');
    const { data, error } = await listQ;
    if (error) throw error;
    res.json({ playlists: data || [], provider: 'cleared_library' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Audiomack OAuth ────────────────────────────────────────
app.get('/music/auth/audiomack', (req, res) => {
  const channelId = req.query.channel_id || CHANNEL_ID;
  const state = crypto.randomBytes(16).toString('hex');
  oauthState.set(state, { provider: 'audiomack', channelId, at: Date.now() });

  if (!AUDIOMACK_CLIENT_ID) {
    // Dev/mock: bounce to callback with mock code
    return res.redirect(
      `${PUBLIC_BASE}/api/auth/audiomack/callback?code=mock-audiomack&state=${state}&channel_id=${channelId}`
    );
  }
  const url = new URL('https://audiomack.com/oauth/authenticate');
  url.searchParams.set('client_id', AUDIOMACK_CLIENT_ID);
  url.searchParams.set('redirect_uri', AUDIOMACK_REDIRECT);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'playlist_read');
  url.searchParams.set('state', state);
  res.redirect(url.toString());
});

app.get('/api/auth/audiomack/callback', async (req, res) => {
  try {
    const code = req.query.code;
    const state = String(req.query.state || '');
    const st = oauthState.get(state) || {
      channelId: req.query.channel_id || CHANNEL_ID,
      provider: 'audiomack',
    };
    oauthState.delete(state);
    if (!code) return res.status(400).send('missing code');
    if (!supabase) return res.status(503).send('Supabase not configured');

    let accessToken = `mock-audiomack-${Date.now()}`;
    let refreshToken = null;
    if (AUDIOMACK_CLIENT_ID && AUDIOMACK_CLIENT_SECRET && !String(code).startsWith('mock-')) {
      try {
        const tokenRes = await fetch('https://audiomack.com/oauth/token', {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code: String(code),
            redirect_uri: AUDIOMACK_REDIRECT,
            client_id: AUDIOMACK_CLIENT_ID,
            client_secret: AUDIOMACK_CLIENT_SECRET,
          }),
        });
        const tj = await tokenRes.json();
        if (tj.access_token) {
          accessToken = tj.access_token;
          refreshToken = tj.refresh_token || null;
        }
      } catch (e) {
        console.warn('[MUSIC] Audiomack token exchange failed, using mock:', e.message);
      }
    }

    await upsertProvider(st.channelId, 'audiomack', accessToken, refreshToken);
    await seedAudiomackCatalog(st.channelId);
    console.log('[MUSIC] Audiomack Connected');
    res.redirect(`${PUBLIC_BASE}/command-center?music=audiomack_connected`);
  } catch (e) {
    res.status(500).send(String(e.message || e));
  }
});

app.get('/music/audiomack/playlists', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.query.channel_id || CHANNEL_ID;
    let plQ = supabase
      .from('music_playlists')
      .select('*, music_playlist_items(order_index, music_tracks(*))')
      .eq('channel_id', channelId);
    if (dbHasProviderColumns) plQ = plQ.eq('provider', 'audiomack');
    const { data, error } = await plQ;
    if (error) throw error;
    const playlists = dbHasProviderColumns
      ? data || []
      : (data || []).filter((pl) =>
          (pl.music_playlist_items || []).some(
            (it) => it.music_tracks?.source === legacyTrackSource('audiomack')
          )
        );
    res.json({ playlists, provider: 'audiomack' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/music/audiomack/tracks', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const playlistId = req.query.playlist_id;
    if (!playlistId) return res.status(400).json({ error: 'playlist_id required' });
    const { data, error } = await supabase
      .from('music_playlist_items')
      .select('order_index, music_tracks(*)')
      .eq('playlist_id', playlistId)
      .order('order_index');
    if (error) throw error;
    const tracks = (data || [])
      .map((r) => r.music_tracks)
      .filter((t) => t && t.is_cleared_for_live)
      .map((t) => ({
        ...t,
        stream_url: t.stream_url || t.file_url,
      }));
    res.json({ tracks });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── TikTok Sounds OAuth ────────────────────────────────────
app.get('/music/auth/tiktok', (req, res) => {
  const channelId = req.query.channel_id || CHANNEL_ID;
  const state = crypto.randomBytes(16).toString('hex');
  oauthState.set(state, { provider: 'tiktok_sounds', channelId, at: Date.now() });

  if (!TIKTOK_CLIENT_KEY) {
    return res.redirect(
      `${PUBLIC_BASE}/api/auth/tiktok/callback?code=mock-tiktok&state=${state}&channel_id=${channelId}`
    );
  }
  const url = new URL('https://www.tiktok.com/v2/auth/authorize/');
  url.searchParams.set('client_key', TIKTOK_CLIENT_KEY);
  url.searchParams.set('redirect_uri', TIKTOK_REDIRECT);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', TIKTOK_SCOPES);
  url.searchParams.set('state', state);
  url.searchParams.set('disable_auto_auth', '1');
  res.redirect(url.toString());
});

app.get('/api/auth/tiktok/callback', async (req, res) => {
  try {
    const oauthErr = req.query.error;
    if (oauthErr) {
      const desc = String(req.query.error_description || oauthErr);
      console.warn('[MUSIC] TikTok OAuth error:', desc);
      return res.redirect(
        `${PUBLIC_BASE}/command-center?music=tiktok_error&reason=${encodeURIComponent(desc)}`
      );
    }
    const code = req.query.code;
    const state = String(req.query.state || '');
    const st = oauthState.get(state) || {
      channelId: req.query.channel_id || CHANNEL_ID,
      provider: 'tiktok_sounds',
    };
    oauthState.delete(state);
    if (!code) return res.status(400).send('missing code');
    if (!supabase) return res.status(503).send('Supabase not configured');

    let accessToken = `mock-tiktok-${Date.now()}`;
    let refreshToken = null;
    if (TIKTOK_CLIENT_KEY && TIKTOK_CLIENT_SECRET && !String(code).startsWith('mock-')) {
      try {
        const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_key: TIKTOK_CLIENT_KEY,
            client_secret: TIKTOK_CLIENT_SECRET,
            code: String(code),
            grant_type: 'authorization_code',
            redirect_uri: TIKTOK_REDIRECT,
          }),
        });
        const tj = await tokenRes.json();
        const tok = tj.access_token || tj.data?.access_token;
        if (tok) {
          accessToken = tok;
          refreshToken = tj.refresh_token || tj.data?.refresh_token || null;
        }
      } catch (e) {
        console.warn('[MUSIC] TikTok token exchange failed, using mock:', e.message);
      }
    }

    await upsertProvider(st.channelId, 'tiktok_sounds', accessToken, refreshToken);
    await seedTikTokCatalog(st.channelId);
    console.log('[MUSIC] TikTok Sounds Connected');
    res.redirect(`${PUBLIC_BASE}/command-center?music=tiktok_connected`);
  } catch (e) {
    res.status(500).send(String(e.message || e));
  }
});

app.get('/music/tiktok/sounds', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.query.channel_id || CHANNEL_ID;
    const { count } = await supabase
      .from('music_playlists')
      .select('*', { count: 'exact', head: true })
      .eq('channel_id', channelId)
      .eq('provider', 'tiktok_sounds');
    if (!count) await seedTikTokCatalog(channelId);

    const { data, error } = await supabase
      .from('music_playlists')
      .select('*, music_playlist_items(order_index, music_tracks(*))')
      .eq('channel_id', channelId)
      .eq('provider', 'tiktok_sounds');
    if (error) throw error;
    res.json({ playlists: data || [], provider: 'tiktok_sounds' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── Pads ───────────────────────────────────────────────────
app.post('/music/pad/load', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.body?.channel_id || CHANNEL_ID;
    const pad_slot = String(req.body?.pad_slot || '').toUpperCase();
    const playlist_id = req.body?.playlist_id;
    if (!['M1', 'M2', 'M3', 'M4', 'M5', 'M6'].includes(pad_slot)) {
      return res.status(400).json({ error: 'pad_slot must be M1–M6' });
    }
    if (!playlist_id) return res.status(400).json({ error: 'playlist_id required' });

    const { data: items } = await supabase
      .from('music_playlist_items')
      .select('order_index, music_tracks(*)')
      .eq('playlist_id', playlist_id)
      .order('order_index');
    const tracks = (items || [])
      .map((i) => i.music_tracks)
      .filter((t) => t && t.is_cleared_for_live);
    const first = tracks[0] || null;

    const { data: pad, error } = await supabase
      .from('music_pads')
      .upsert(
        {
          channel_id: channelId,
          pad_slot,
          playlist_id,
          current_track_id: first?.id || null,
          is_playing: false,
          volume: Number(req.body?.volume ?? 0.8),
        },
        { onConflict: 'channel_id,pad_slot' }
      )
      .select('*, music_playlists(*), music_tracks:current_track_id(*)')
      .single();
    if (error) throw error;

    console.log(`[MUSIC] Playlist Loaded to Pad ${pad_slot}`);
    res.json({ ok: true, pad, tracks });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/music/pad/play', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.body?.channel_id || CHANNEL_ID;
    const pad_slot = String(req.body?.pad_slot || '').toUpperCase();
    const track_id = req.body?.track_id;
    if (!pad_slot) return res.status(400).json({ error: 'pad_slot required' });

    let track = null;
    if (track_id) {
      const { data } = await supabase.from('music_tracks').select('*').eq('id', track_id).maybeSingle();
      track = data;
    } else {
      const { data: pad } = await supabase
        .from('music_pads')
        .select('current_track_id, music_tracks:current_track_id(*)')
        .eq('channel_id', channelId)
        .eq('pad_slot', pad_slot)
        .maybeSingle();
      track = pad?.music_tracks || null;
    }
    if (!track) return res.status(404).json({ error: 'Track not found' });
    if (!track.is_cleared_for_live) {
      return res.status(403).json({
        error: 'Track not cleared for LIVE',
        blocked: true,
      });
    }

    const stream_url = track.stream_url || track.file_url;
    if (!stream_url) {
      return res.status(400).json({ error: 'No CDN stream_url — local files are not allowed' });
    }

    // Stop other pads on channel (crossfade handled client-side 3s)
    await supabase
      .from('music_pads')
      .update({ is_playing: false })
      .eq('channel_id', channelId)
      .neq('pad_slot', pad_slot);

    await supabase.from('music_pads').upsert(
      {
        channel_id: channelId,
        pad_slot,
        current_track_id: track.id,
        is_playing: true,
      },
      { onConflict: 'channel_id,pad_slot' }
    );

    await supabase.from('music_now_playing').upsert({
      channel_id: channelId,
      track_id: track.id,
      started_at: new Date().toISOString(),
      is_playing: true,
    });

    const provider = track.provider || 'tiktok_sounds';
    const overlay = overlayText(track, provider);
    await obsCall('/source/visibility', {
      sourceName: 'Now_Playing',
      visible: true,
      settings: { text: overlay, track, stream_url },
    });

    const signed = signStreamUrl(track.id, stream_url);
    console.log(`[MUSIC] Pad ${pad_slot} Playing via ${providerLabel(provider)}`);
    res.json({
      ok: true,
      pad_slot,
      track,
      stream_url: signed.stream_url,
      signed: signed.signed,
      expires_in: signed.expires_in,
      overlay,
      provider,
      label: `via ${providerLabel(provider)}`,
      crossfade_sec: 3,
      auto_duck: { threshold: 0.35, ducked_gain: 0.2, restore_ms: 2000 },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/music/pad/pause', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.body?.channel_id || CHANNEL_ID;
    const pad_slot = String(req.body?.pad_slot || '').toUpperCase();
    await supabase
      .from('music_pads')
      .update({ is_playing: false })
      .eq('channel_id', channelId)
      .eq('pad_slot', pad_slot);
    await supabase.from('music_now_playing').update({ is_playing: false }).eq('channel_id', channelId);
    res.json({ ok: true, is_playing: false });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/music/pad/stop', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.body?.channel_id || CHANNEL_ID;
    const pad_slot = String(req.body?.pad_slot || '').toUpperCase();
    await supabase
      .from('music_pads')
      .update({ is_playing: false, current_track_id: null })
      .eq('channel_id', channelId)
      .eq('pad_slot', pad_slot);
    await supabase
      .from('music_now_playing')
      .update({ is_playing: false, track_id: null })
      .eq('channel_id', channelId);
    await obsCall('/source/visibility', { sourceName: 'Now_Playing', visible: false });
    res.json({ ok: true, stopped: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/music/pads', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.query.channel_id || CHANNEL_ID;
    const { data, error } = await supabase
      .from('music_pads')
      .select('*, music_playlists(*), music_tracks:current_track_id(*)')
      .eq('channel_id', channelId)
      .order('pad_slot');
    if (error) throw error;
    res.json({ pads: data || [] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/music/now-playing', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.query.channel_id || CHANNEL_ID;
    const { data: pad } = await supabase
      .from('music_pads')
      .select('*, music_tracks:current_track_id(*), music_playlists(*)')
      .eq('channel_id', channelId)
      .eq('is_playing', true)
      .maybeSingle();

    const { data } = await supabase
      .from('music_now_playing')
      .select('*, music_tracks(*)')
      .eq('channel_id', channelId)
      .maybeSingle();

    const track = pad?.music_tracks || data?.music_tracks || null;
    const provider = track?.provider || 'audiomack';
    const overlay = track ? overlayText(track, provider) : null;
    res.json({
      is_playing: Boolean(pad?.is_playing || data?.is_playing),
      pad_slot: pad?.pad_slot || null,
      track,
      provider,
      label: track ? `via ${providerLabel(provider)}` : null,
      overlay,
      stream_url: track?.stream_url || track?.file_url || null,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/music/providers', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.query.channel_id || CHANNEL_ID;
    const dbSlugs = dbHasProviderColumns
      ? [...ALLOWED_PROVIDERS]
      : Object.values(LEGACY_DB_PROVIDER);
    const { data, error } = await supabase
      .from('music_providers')
      .select('id, provider, is_connected, connected_at')
      .eq('channel_id', channelId)
      .in('provider', dbSlugs);
    if (error) throw error;
    const providers = (data || []).map((row) => ({
      ...row,
      provider: logicalProvider(row.provider),
    }));
    res.json({
      providers,
      allowed: [...ALLOWED_PROVIDERS],
      blocked: [...BLOCKED_PERSONAL],
      personalStreamingWarning: PERSONAL_BLOCK_MSG,
      auth: {
        audiomack: `/api/music/auth/audiomack?channel_id=${channelId}`,
        cleared_library: { method: 'POST', path: '/music/connect', body: { provider: 'cleared_library', channel_id: channelId } },
      },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/music/tracks', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.query.channel_id || CHANNEL_ID;
    let q = supabase
      .from('music_tracks')
      .select('*')
      .eq('channel_id', channelId)
      .eq('is_cleared_for_live', true);
    if (req.query.provider) {
      const logical = String(req.query.provider);
      if (dbHasProviderColumns) q = q.eq('provider', logical);
      else q = q.eq('source', legacyTrackSource(logical));
    }
    const { data, error } = await q.order('created_at', { ascending: false });
    if (error) throw error;
    res.json({
      tracks: (data || []).map((t) => ({ ...t, stream_url: t.stream_url || t.file_url })),
      clearedOnly: true,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/music/playlists', async (req, res) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Supabase not configured' });
    const channelId = req.query.channel_id || CHANNEL_ID;
    let q = supabase
      .from('music_playlists')
      .select('*, music_playlist_items(order_index, music_tracks(*))')
      .eq('channel_id', channelId);
    if (req.query.provider) {
      const logical = String(req.query.provider);
      if (dbHasProviderColumns) q = q.eq('provider', logical);
      else q = q.eq('source', legacyTrackSource(logical));
    }
    const { data, error } = await q.order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ playlists: data || [] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/music/play', async (req, res) => {
  req.body = { ...(req.body || {}), pad_slot: req.body?.pad_slot || 'M1' };
  // Forward to pad play handler by re-invoking logic via internal fetch
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/music/pad/play`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req.body),
    });
    const j = await r.json();
    return res.status(r.status).json(j);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

app.post('/music/pause', async (req, res) => {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/music/pad/pause`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req.body || {}),
    });
    const j = await r.json();
    return res.status(r.status).json(j);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

probeMusicSchema()
  .catch((e) => console.warn('[MUSIC] schema probe failed', e.message))
  .finally(() => {
    app.listen(PORT, () => {
      console.log(`[MUSIC] Engine Started — listening on :${PORT}`);
      console.log('[MUSIC] LIVE providers: Audiomack + Cleared Library ONLY');
      console.log('[MUSIC] Personal streaming (Spotify/iTunes/YouTube Music) BLOCKED');
    });
  });
