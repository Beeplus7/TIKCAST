#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOST="${TIKCAST_VPS_HOST:-87.106.103.43}"
USER="${TIKCAST_VPS_USER:-root}"
REMOTE="/var/www/tikcast"

if [[ -z "${SSHPASS:-}" && -z "${TIKCAST_SSH_KEY:-}" ]]; then
  echo "Set SSHPASS or use ssh-agent / TIKCAST_SSH_KEY"
  exit 1
fi

if [[ -n "${TIKCAST_SSH_KEY:-}" ]]; then
  RSYNC_SSH=(ssh -i "$TIKCAST_SSH_KEY" -o StrictHostKeyChecking=accept-new)
elif [[ -n "${SSHPASS:-}" ]]; then
  RSYNC_SSH=(sshpass -e ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no -o StrictHostKeyChecking=accept-new)
else
  RSYNC_SSH=(ssh -o StrictHostKeyChecking=accept-new)
fi

# macOS rsync rejects complex -e strings; RSYNC_RSH is reliable with sshpass.
RSYNC_EXCLUDES=(
  --exclude node_modules --exclude .next --exclude 'apps/*/node_modules'
  --exclude 'apps/dashboard/.next' --exclude 'apps/safety-service/.venv'
  --exclude .git --exclude '*.log' --exclude .DS_Store --exclude .env
)
if [[ -n "${SSHPASS:-}" ]]; then
  RSYNC_RSH='sshpass -e ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no -o StrictHostKeyChecking=accept-new'
  env RSYNC_RSH="$RSYNC_RSH" rsync -az --delete "${RSYNC_EXCLUDES[@]}" \
    "$ROOT/" "$USER@$HOST:$REMOTE/"
elif [[ -n "${TIKCAST_SSH_KEY:-}" ]]; then
  rsync -az --delete "${RSYNC_EXCLUDES[@]}" \
    -e "ssh -i $TIKCAST_SSH_KEY -o StrictHostKeyChecking=accept-new" \
    "$ROOT/" "$USER@$HOST:$REMOTE/"
else
  rsync -az --delete "${RSYNC_EXCLUDES[@]}" \
    -e "ssh -o StrictHostKeyChecking=accept-new" \
    "$ROOT/" "$USER@$HOST:$REMOTE/"
fi

if [[ -f /tmp/tikcast.dashboard.env.local ]]; then
  SCP=(scp -o StrictHostKeyChecking=accept-new)
  if [[ -n "${SSHPASS:-}" ]]; then
    SCP=(sshpass -e scp -o PreferredAuthentications=password -o PubkeyAuthentication=no -o StrictHostKeyChecking=accept-new)
  elif [[ -n "${TIKCAST_SSH_KEY:-}" ]]; then
    SCP=(scp -i "$TIKCAST_SSH_KEY" -o StrictHostKeyChecking=accept-new)
  fi
  "${SCP[@]}" /tmp/tikcast.dashboard.env.local "$USER@$HOST:$REMOTE/apps/dashboard/.env.local" || true
fi

REMOTE_DIR="${REMOTE}"
"${RSYNC_SSH[@]}" "$USER@$HOST" "ENV=${REMOTE_DIR}/.env
OUT=${REMOTE_DIR}/apps/dashboard/.env.production.local
if [[ -f \"\$ENV\" ]]; then
  grep -E '^(SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY|STREAM_SETTINGS_KEY|MUSIC_ENCRYPTION_KEY|CHANNEL_ID|LIVEKIT_API_KEY|LIVEKIT_API_SECRET|LIVEKIT_URL|NEXT_PUBLIC_LIVEKIT_URL)=' \"\$ENV\" > \"\$OUT\" 2>/dev/null || true
fi
cd ${REMOTE_DIR}/apps/dashboard && npm install && npm run build
cd ${REMOTE_DIR} && pm2 restart deploy/ecosystem.config.cjs || pm2 start deploy/ecosystem.config.cjs
pm2 save"
echo "Deployed → https://tikcast.aikova.co.uk (VPS $HOST · tikcast.cloud when DNS points here)"
