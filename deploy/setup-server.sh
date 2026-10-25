#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 24.04 server for RSS-GPT. Run as root:
#
#   bash deploy/setup-server.sh https://github.com/<you>/rssgpt.git rssgpt.in
#
# Afterwards: put the env file and the data in place (DEPLOY.md, steps 4-5),
# then run deploy/update.sh.
set -euo pipefail

REPO_URL="${1:?usage: setup-server.sh <git repo url> <domain>}"
DOMAIN="${2:?usage: setup-server.sh <git repo url> <domain>}"

apt-get update
apt-get install -y python3.12 python3.12-venv python3-pip git nginx certbot python3-certbot-nginx curl rsync
# Node 20 for building the frontend.
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

id rssgpt >/dev/null 2>&1 || useradd --system --create-home --home-dir /srv/rssgpt --shell /bin/bash rssgpt
mkdir -p /srv/rssgpt /etc/rssgpt /var/www/rssgpt
chown -R rssgpt:rssgpt /srv/rssgpt /var/www/rssgpt

if [ ! -d /srv/rssgpt/app/.git ]; then
  sudo -u rssgpt git clone "$REPO_URL" /srv/rssgpt/app
fi
sudo -u rssgpt python3.12 -m venv /srv/rssgpt/venv
sudo -u rssgpt /srv/rssgpt/venv/bin/pip install --upgrade pip
sudo -u rssgpt /srv/rssgpt/venv/bin/pip install -r /srv/rssgpt/app/backend/requirements-api.txt

cp /srv/rssgpt/app/deploy/gunicorn.conf.py /etc/rssgpt/gunicorn.conf.py
cp /srv/rssgpt/app/deploy/rssgpt-api.service /etc/systemd/system/rssgpt-api.service
systemctl daemon-reload
systemctl enable rssgpt-api

sed "s/rssgpt\.in/${DOMAIN}/g" /srv/rssgpt/app/deploy/nginx-rssgpt.conf > /etc/nginx/sites-available/rssgpt
ln -sf /etc/nginx/sites-available/rssgpt /etc/nginx/sites-enabled/rssgpt
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo
echo "Done. Next:"
echo "  1. Put the env file at /srv/rssgpt/app/backend/.env   (DEPLOY.md step 4)"
echo "  2. Copy the data folder to /srv/rssgpt/app/backend/data (DEPLOY.md step 5)"
echo "  3. bash /srv/rssgpt/app/deploy/update.sh"
echo "  4. certbot --nginx -d ${DOMAIN} -d www.${DOMAIN}"
