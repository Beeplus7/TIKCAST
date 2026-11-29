#!/usr/bin/env node
/**
 * Apply 20241129120000_channel_stream_destinations.sql (same pooler logic as cleared-library script).
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

function buildUrls() {
  const urls = [];
  if (process.env.SUPABASE_POOLER_URL) urls.push(process.env.SUPABASE_POOLER_URL);
  if (process.env.SUPABASE_DB_URL) urls.push(process.env.SUPABASE_DB_URL);
  const base = process.env.SUPABASE_DB_URL || '';
  const ref = (process.env.NEXT_PUBLIC_SUPABASE_URL || '')
    .replace('https://', '')
    .replace('http://', '')
    .split('.')[0];
  try {
    const u = new URL(base);
    if (ref && u.password) {
      const pass = decodeURIComponent(u.password);
      const poolHosts = [
        'aws-0-eu-west-1.pooler.supabase.com',
        'aws-0-eu-west-2.pooler.supabase.com',
        'aws-1-eu-west-1.pooler.supabase.com',
        'aws-1-eu-west-2.pooler.supabase.com',
        'aws-0-eu-central-1.pooler.supabase.com',
      ];
      for (const host of poolHosts) {
        for (const port of [6543, 5432]) {
          urls.push(
            `postgresql://postgres.${ref}:${encodeURIComponent(pass)}@${host}:${port}/postgres`
          );
        }
      }
    }
  } catch {}
  return [...new Set(urls.filter(Boolean))];
}

const sql = fs.readFileSync(
  path.join(__dirname, '../supabase/migrations/20241129120000_channel_stream_destinations.sql'),
  'utf8'
);

(async () => {
  let last;
  for (const connectionString of buildUrls()) {
    const client = new Client({
      connectionString,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 15000,
    });
    try {
      await client.connect();
      console.log('[MIGRATE] Connected', connectionString.replace(/:[^:@/]+@/, ':***@'));
      await client.query(sql);
      await client.query("notify pgrst, 'reload schema'");
      console.log('[MIGRATE] channel_stream_destinations OK');
      await client.end();
      return;
    } catch (e) {
      last = e.message;
      try {
        await client.end();
      } catch {}
    }
  }
  console.error('[MIGRATE] FAILED:', last);
  console.error(
    'Run supabase/migrations/20241129120000_channel_stream_destinations.sql in Supabase SQL editor.'
  );
  process.exit(1);
})();