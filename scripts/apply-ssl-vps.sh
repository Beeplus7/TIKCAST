#!/usr/bin/env bash
# Issue / renew Let's Encrypt for tikcast.cloud on the IONOS VPS.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOST="${TIKCAST_VPS_HOST:-87.106.103.43}"
USER="${TIKCAST_VPS_USER:-root}"
DOMAINS="${TIKCAST_SSL_DOMAINS:-tikcast.cloud}"
EMAIL="${TIKCAST_SSL_EMAIL:-admin@tikcast.cloud}"

if [[ -z "${SSHPASS:-}" && -z "${TIKCAST_SSH_KEY:-}" ]]; then
  echo "Set SSHPASS or TIKCAST_SSH_KEY"
  exit 1
fi

if [[ -n "${TIKCAST_SSH_KEY:-}" ]]; then
  SSH=(ssh -i "$TIKCAST_SSH_KEY" -o StrictHostKeyChecking=accept-new)
elif [[ -n "${SSHPASS:-}" ]]; then
  SSH=(sshpass -e ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no -o StrictHostKeyChecking=accept-new)
else
  SSH=(ssh -o StrictHostKeyChecking=accept-new)
fi

"${SSH[@]}" "$USER@$HOST" bash -s <<REMOTE
set -euo pipefail
mkdir -p /var/www/letsencrypt
if ! command -v certbot >/dev/null; then
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y certbot python3-certbot-nginx
fi
REMOTE

# Bootstrap HTTP-only vhost so Certbot can validate (certs may not exist yet on first run)
"${SSH[@]}" "$USER@$HOST" "test -f /etc/letsencrypt/live/tikcast.cloud/fullchain.pem" || {
  cat <<'BOOT' | "${SSH[@]}" "$USER@$HOST" 'tee /etc/nginx/sites-available/tikcast.cloud-bootstrap >/dev/null'
server {
    listen 80;
    listen [::]:80;
    server_name tikcast.cloud;
    location /.well-known/acme-challenge/ { root /var/www/letsencrypt; }
    location / { return 200 'ok'; add_header Content-Type text/plain; }
}
BOOT
  "${SSH[@]}" "$USER@$HOST" "ln -sf /etc/nginx/sites-available/tikcast.cloud-bootstrap /etc/nginx/sites-enabled/tikcast.cloud-bootstrap && nginx -t && systemctl reload nginx"
}

IFS=',' read -r -a DOMAIN_ARR <<< "$DOMAINS"
CERTBOT_D=()
for d in "${DOMAIN_ARR[@]}"; do CERTBOT_D+=(-d "$d"); done

"${SSH[@]}" "$USER@$HOST" "certbot certonly --webroot -w /var/www/letsencrypt \
  --non-interactive --agree-tos -m '$EMAIL' --expand \
  \${CERTBOT_D[*]}" 2>/dev/null || \
"${SSH[@]}" "$USER@$HOST" "certbot certonly --webroot -w /var/www/letsencrypt \
  --non-interactive --agree-tos -m '$EMAIL' \
  -d tikcast.cloud"

# Install full vhost from repo (overwrites bootstrap when certs exist)
scp_cmd=(scp -o StrictHostKeyChecking=accept-new)
[[ -n "${SSHPASS:-}" ]] && scp_cmd=(sshpass -e scp -o PreferredAuthentications=password -o PubkeyAuthentication=no -o StrictHostKeyChecking=accept-new)
[[ -n "${TIKCAST_SSH_KEY:-}" ]] && scp_cmd=(scp -i "$TIKCAST_SSH_KEY" -o StrictHostKeyChecking=accept-new)

"${scp_cmd[@]}" "$ROOT/deploy/nginx.tikcast.cloud.conf" "$USER@$HOST:/etc/nginx/sites-available/tikcast.cloud"
"${SSH[@]}" "$USER@$HOST" "ln -sf /etc/nginx/sites-available/tikcast.cloud /etc/nginx/sites-enabled/tikcast.cloud && rm -f /etc/nginx/sites-enabled/tikcast.cloud-bootstrap; nginx -t && systemctl reload nginx"
echo "SSL applied for tikcast.cloud — verify: curl -sI https://tikcast.cloud | head -3"