#!/usr/bin/env node
/**
 * Ingest cleared-library playlists into Supabase via music-engine.
 * Usage: node scripts/ingest-cleared-library.js [--file docs/cleared-library-catalog.json]
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const fs = require('fs');
const path = require('path');

const CHANNEL_ID =
  process.env.CHANNEL_ID || '00000000-0000-4000-8000-000000000001';
const BASE =
  process.env.MUSIC_ENGINE_URL ||
  process.env.NEXT_PUBLIC_MUSIC_ENGINE_URL ||
  'http://127.0.0.1:3003';
const SECRET = process.env.MUSIC_INGEST_SECRET || '';

async function main() {
  const fileArg = process.argv.find((a) => a.startsWith('--file='));
  const file = fileArg
    ? fileArg.split('=')[1]
    : path.join(__dirname, '../docs/cleared-library-catalog.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const playlists = (raw.playlists || []).map((pl) => ({
    name: pl.name,
    tracks: (pl.tracks || []).map((t) => ({
      title: t.title,
      artist: t.artist,
      stream_url: t.stream_url,
    })),
  }));

  const url = `${BASE.replace(/\/$/, '')}/music/admin/ingest-catalog`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(SECRET ? { 'x-ingest-secret': SECRET } : {}),
    },
    body: JSON.stringify({ channel_id: CHANNEL_ID, provider: 'cleared_library', playlists }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('Ingest failed:', j.error || res.status);
    process.exit(1);
  }
  console.log('Ingested cleared_library:', j);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});