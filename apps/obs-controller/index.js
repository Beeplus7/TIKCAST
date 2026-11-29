require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const obsWs = require('obs-websocket-js');
const OBSWebSocket = obsWs.default || obsWs.OBSWebSocket || obsWs;
const { createClient } = require('@supabase/supabase-js');

const PORT = process.env.OBS_CONTROLLER_PORT || 3011;
const OBS_URL = process.env.OBS_WEBSOCKET_URL || 'ws://localhost:4455';
const OBS_PASSWORD = process.env.OBS_WEBSOCKET_PASSWORD || '';
const CHANNEL_ID =
  process.env.CHANNEL_ID || '00000000-0000-4000-8000-000000000001';
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase =
  SUPABASE_URL && SERVICE_KEY
    ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
    : null;

const app = express();
app.use(cors());
app.use(express.json());

const obs = new OBSWebSocket();
let obsConnected = false;
let mockQueue = [];
let reconnectTimer = null;
let lastObsError = null;

function settingsKey() {
  const secret =
    process.env.STREAM_SETTINGS_KEY ||
    process.env.MUSIC_ENCRYPTION_KEY ||
    process.env.MUSIC_TOKEN_SECRET ||
    'tikcast-music-dev-secret-change-me';
  return crypto.createHash('sha256').update(secret).digest();
}

function decryptStreamKey(blob) {
  try {
    const buf = Buffer.from(String(blob), 'base64');
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const data = buf.subarray(28);
    const key = settingsKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

function isRtmpConfigured(url, key) {
  return (
    Boolean(url) &&
    Boolean(key) &&
    !/^\s*rtmp:\/\/\.\.\.\s*$/i.test(url) &&
    !/YOUR_|changeme|TODO|xxx|\.\.\./i.test(key)
  );
}

const CHANNEL_RTMP_PREFIX = '__rtmp_cfg__:';

function decodeChannelRtmpStore(blob) {
  if (!blob || !String(blob).startsWith(CHANNEL_RTMP_PREFIX)) return null;
  try {
    const raw = String(blob).slice(CHANNEL_RTMP_PREFIX.length);
    const j = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (!j?.rtmp_url || !j?.stream_key_encrypted) return null;
    const key = decryptStreamKey(j.stream_key_encrypted);
    if (!key) return null;
    return { url: j.rtmp_url, key };
  } catch {
    return null;
  }
}

async function resolveRtmp(channelId) {
  const envUrl = process.env.TIKTOK_RTMP_URL || '';
  const envKey = process.env.TIKTOK_STREAM_KEY || '';
  if (supabase) {
    const { data, error } = await supabase
      .from('channel_stream_destinations')
      .select('rtmp_url, stream_key_encrypted, updated_at')
      .eq('channel_id', channelId)
      .eq('platform', 'tiktok')
      .maybeSingle();
    if (!error && data?.rtmp_url && data.stream_key_encrypted) {
      const key = decryptStreamKey(data.stream_key_encrypted);
      if (key) {
        return { url: data.rtmp_url, key, source: 'database', updated_at: data.updated_at };
      }
    }
    if (error && /schema cache|PGRST205|channel_stream_destinations/i.test(error.message)) {
      const { data: ch } = await supabase
        .from('channels')
        .select('active_wallpaper, updated_at')
        .eq('id', channelId)
        .maybeSingle();
      const fb = decodeChannelRtmpStore(ch?.active_wallpaper);
      if (fb) {
        return { url: fb.url, key: fb.key, source: 'database', updated_at: ch?.updated_at };
      }
    }
  }
  if (isRtmpConfigured(envUrl, envKey)) {
    return { url: envUrl, key: envKey, source: 'env', updated_at: null };
  }
  return { url: envUrl, key: envKey, source: 'none', updated_at: null };
}

const SCENE_ALIASES = {
  'full-cam': 'Full Cam',
  'split-screen': 'Split Screen',
  reaction: 'Reaction',
  'news-desk': 'News Desk',
  shopping: 'Shopping',
  gaming: 'Gaming',
  'dj-radio': 'DJ Radio',
  'movie-mode': 'Movie Mode',
  brb: 'BRB',
};

function resolveSceneName(name) {
  if (!name) return name;
  const key = String(name).toLowerCase().replace(/\s+/g, '-');
  return SCENE_ALIASES[key] || name;
}

async function connectObs() {
  try {
    await obs.connect(OBS_URL, OBS_PASSWORD || undefined);
    obsConnected = true;
    lastObsError = null;
    console.log('[ENGINE] OBS Connected');
    while (mockQueue.length) {
      const job = mockQueue.shift();
      try {
        await job();
      } catch (e) {
        console.warn('[ENGINE] Queued action failed:', e.message);
      }
    }
    if (reconnectTimer) {
      clearInterval(reconnectTimer);
      reconnectTimer = null;
    }
  } catch (err) {
    obsConnected = false;
    lastObsError = err?.message || String(err);
    if (!reconnectTimer) {
      console.log('[ENGINE] OBS offline — retrying');
      reconnectTimer = setInterval(() => {
        connectObs().catch(() => {});
      }, 5000);
    }
  }
}

obs.on('ConnectionClosed', () => {
  obsConnected = false;
  console.log('[ENGINE] OBS offline — retrying');
  if (!reconnectTimer) {
    reconnectTimer = setInterval(() => {
      connectObs().catch(() => {});
    }, 5000);
  }
});

async function switchScene(sceneName) {
  const resolved = resolveSceneName(sceneName);
  if (!obsConnected) {
    mockQueue.push(() => switchScene(sceneName));
    console.log(`[ENGINE] Scene Switched to ${resolved} (mock)`);
    return { ok: true, mock: true, sceneName: resolved };
  }
  await obs.call('SetCurrentProgramScene', { sceneName: resolved });
  console.log(`[ENGINE] Scene Switched to ${resolved}`);
  return { ok: true, sceneName: resolved };
}

async function setWallpaper(fileUrl) {
  if (!fileUrl) {
    return { ok: false, error: 'fileUrl required' };
  }
  if (!obsConnected) {
    console.log(`[ENGINE] Wallpaper set to ${fileUrl} (mock)`);
    return { ok: true, mock: true, fileUrl };
  }
  try {
    await obs.call('SetInputSettings', {
      inputName: 'Wallpaper',
      inputSettings: { local_file: fileUrl, is_local_file: true },
    });
    console.log(`[ENGINE] Wallpaper updated: ${fileUrl}`);
  } catch {
    await setSourceVisibility('Wallpaper', true);
    console.log(`[ENGINE] Wallpaper source toggled (fallback): ${fileUrl}`);
  }
  return { ok: true, fileUrl };
}

async function setSourceVisibility(sourceName, visible) {
  if (!obsConnected) {
    return { ok: true, mock: true, sourceName, visible };
  }
  await obs.call('SetSceneItemEnabled', {
    sceneName: await getCurrentScene(),
    sceneItemId: await findSceneItemId(sourceName),
    sceneItemEnabled: visible,
  });
  return { ok: true, sourceName, visible };
}

async function getCurrentScene() {
  const { currentProgramSceneName } = await obs.call('GetCurrentProgramScene');
  return currentProgramSceneName;
}

async function findSceneItemId(sourceName) {
  const sceneName = await getCurrentScene();
  const { sceneItems } = await obs.call('GetSceneItemList', { sceneName });
  const item = sceneItems.find((i) => i.sourceName === sourceName || i.sourceName.includes(sourceName));
  if (!item) throw new Error(`Source not found: ${sourceName}`);
  return item.sceneItemId;
}

async function startStream() {
  if (!obsConnected) {
    console.log('[ENGINE] Stream start (mock)');
    return { ok: true, mock: true, streaming: true };
  }
  const status = await obs.call('GetStreamStatus');
  if (status.outputActive) {
    return { ok: true, streaming: true, already: true };
  }
  await obs.call('StartStream');
  console.log('[ENGINE] Stream started');
  return { ok: true, streaming: true };
}

async function stopStream() {
  if (!obsConnected) {
    console.log('[ENGINE] Stream stop (mock)');
    return { ok: true, mock: true, streaming: false };
  }
  await obs.call('StopStream');
  console.log('[ENGINE] Stream stopped');
  return { ok: true, streaming: false };
}

app.get('/health', async (_req, res) => {
  const channelId = _req.query.channel_id || CHANNEL_ID;
  const rtmp = await resolveRtmp(channelId);
  const rtmpConfigured = isRtmpConfigured(rtmp.url, rtmp.key);
  res.json({
    service: 'obs-controller',
    obsConnected,
    mockQueueLength: mockQueue.length,
    obsUrl: OBS_URL,
    passwordSet: Boolean(OBS_PASSWORD),
    lastError: lastObsError,
    rtmpConfigured,
    rtmpSource: rtmp.source,
    rtmpUrlSet: Boolean(rtmp.url) && !/^\s*rtmp:\/\/\.\.\.\s*$/i.test(rtmp.url),
    streamKeySet: Boolean(rtmp.key),
    ok: true,
  });
});

app.get('/stream/config', async (req, res) => {
  const channelId = req.query.channel_id || CHANNEL_ID;
  const rtmp = await resolveRtmp(channelId);
  const rtmpConfigured = isRtmpConfigured(rtmp.url, rtmp.key);
  res.json({
    ok: true,
    obsConnected,
    rtmpConfigured,
    rtmpSource: rtmp.source,
    rtmpUrlSet: Boolean(rtmp.url) && !/^\s*rtmp:\/\/\.\.\.\s*$/i.test(rtmp.url),
    streamKeySet: Boolean(rtmp.key),
    goLiveReady: obsConnected && rtmpConfigured,
    blockers: [
      !obsConnected ? 'OBS WebSocket not connected (:4455)' : null,
      !OBS_PASSWORD ? 'OBS_WEBSOCKET_PASSWORD empty in .env' : null,
      !rtmpConfigured
        ? 'Set TikTok RTMP in Command Center → Studio settings (or legacy .env)'
        : null,
    ].filter(Boolean),
  });
});

app.post('/scene', async (req, res) => {
  try {
    const { sceneName } = req.body;
    if (!sceneName) {
      return res.status(400).json({ error: 'sceneName required' });
    }
    const result = await switchScene(sceneName);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/wallpaper', async (req, res) => {
  try {
    const { fileUrl } = req.body;
    const result = await setWallpaper(fileUrl);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/stream/start', async (_req, res) => {
  try {
    res.json(await startStream());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/stream/stop', async (_req, res) => {
  try {
    res.json(await stopStream());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/source/visibility', async (req, res) => {
  try {
    const { sourceName, visible, settings } = req.body || {};
    if (!sourceName) return res.status(400).json({ error: 'sourceName required' });
    const enabled = visible !== false;

    if (settings?.text && obsConnected) {
      try {
        await obs.call('SetInputSettings', {
          inputName: sourceName,
          inputSettings: { text: settings.text },
          overlay: true,
        });
      } catch {
        /* text source optional */
      }
    }

    if (settings?.fileUrl && obsConnected && sourceName === 'Music_Bank') {
      try {
        await obs.call('SetInputSettings', {
          inputName: 'Music_Bank',
          inputSettings: {
            local_file: settings.fileUrl,
            is_local_file: true,
          },
          overlay: true,
        });
      } catch {
        /* media source optional */
      }
    }

    try {
      const result = await setSourceVisibility(sourceName, enabled);
      console.log(`[ENGINE] Source ${sourceName} visible=${enabled}`);
      res.json({ ...result, settings: settings || null });
    } catch (e) {
      console.log(`[ENGINE] Source ${sourceName} visible=${enabled} (mock/fallback): ${e.message}`);
      res.json({ ok: true, mock: true, sourceName, visible: enabled, settings: settings || null });
    }
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

connectObs().catch(() => {});

app.listen(PORT, () => {
  console.log(`[ENGINE] OBS Controller listening on :${PORT}`);
});

module.exports = {
  switchScene,
  setWallpaper,
  setSourceVisibility,
  startStream,
  stopStream,
};