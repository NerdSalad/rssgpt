#!/usr/bin/env bash
# Pull the latest code, install, build the frontend, restart the API. Run as
# root on the server after every push:
#
#   bash /srv/rssgpt/app/deploy/update.sh
set -euo pipefail

APP=/srv/rssgpt/app

sudo -u rssgpt git -C "$APP" pull --ff-only
sudo -u rssgpt /srv/rssgpt/venv/bin/pip install -q -r "$APP/backend/requirements-api.txt"

# Frontend: built with the production env (frontend/.env.production on the
# server, see DEPLOY.md), then published to the folder nginx serves.
cd "$APP/frontend"
sudo -u rssgpt npm ci --no-audit --no-fund
sudo -u rssgpt npm run build
rsync -a --delete "$APP/frontend/dist/" /var/www/rssgpt/

systemctl restart rssgpt-api
sleep 5
curl -fsS http://127.0.0.1:8000/api/v1/health/live && echo "  API up"
