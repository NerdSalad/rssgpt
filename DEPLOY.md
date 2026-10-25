# Deploying RSS-GPT

One Ubuntu server runs everything. nginx serves the built frontend, and `/api` goes to the FastAPI backend under gunicorn. That puts the site and the API on one domain, so CORS doesn't come into it.

This is the same layout as AmbedkarGPT's droplet setup (its `deploy/` folder). A server is used rather than Lambda because, with live web research, one post can take 30–90 s, and API Gateway in front of Lambda cuts requests off at 30 s.

```
browser ──https──▶ nginx (rssgpt.in)
                    ├─ /            → /var/www/rssgpt          (frontend/dist)
                    └─ /api/...     → gunicorn 127.0.0.1:8000  (backend)
                                        ├─ MongoDB Atlas  (rssgpt db + AmbedkarGPT news, read-only)
                                        ├─ Pinecone       (rssgpt_bjp namespace)
                                        ├─ DeepSeek / OpenAI / Gemini
                                        └─ 2Factor SMS, Gmail SMTP, DuckDuckGo search
```

## What you need

- **A server.** Ubuntu 24.04 with 2 vCPU and **4 GB RAM**, for example a DigitalOcean droplet (~$24/month), AWS Lightsail or EC2 t3.medium. Mumbai/Bangalore region.
- **A domain**, e.g. `rssgpt.in`. Point an **A record** for `rssgpt.in` and `www` at the server's IP.
- **A private GitHub repository** for this code.
- **The three AI keys:** DeepSeek, OpenAI and Gemini.

## 1. Push the code to GitHub (on your PC)

```powershell
cd D:\Comdur\RSS_GPT
git checkout -b main
git merge redesign/saffron-broadsheet
git remote add origin https://github.com/<you>/rssgpt.git
git push -u origin main
```

`.env` files, transcripts and corpora are git-ignored, so no secrets or large data are pushed. Steps 4 and 5 move them to the server separately.

## 2. Set up the server (once)

SSH in as root and run:

```bash
git clone https://github.com/<you>/rssgpt.git /tmp/rssgpt
bash /tmp/rssgpt/deploy/setup-server.sh https://github.com/<you>/rssgpt.git rssgpt.in
```

For a private repo, use a GitHub deploy key or a personal access token in the URL.

The script does the following:
- installs Python 3.12, Node 20, nginx and certbot;
- creates the `rssgpt` user;
- clones the code to `/srv/rssgpt/app` and creates the venv;
- installs the backend;
- installs the systemd service and the nginx site.

## 3. Let the server reach the outside services

- **MongoDB Atlas → Network Access:** add the server's IP. RSS-GPT's database and AmbedkarGPT's news are on the same cluster.
- **Google Cloud Console → OAuth client → Authorised JavaScript origins:** add `https://rssgpt.in` and `https://www.rssgpt.in`. Without these, Google sign-in fails with "origin not allowed".

## 4. Environment files (on the server)

**Backend:** copy your local `backend\.env` to the server.

```powershell
scp D:\Comdur\RSS_GPT\backend\.env root@<server-ip>:/srv/rssgpt/app/backend/.env
```

Then change these lines **on the server**:

```ini
APP_ENV=production                 # hides source videos and /docs, see backend/rssgpt.py
CORS_ORIGINS=https://rssgpt.in,https://www.rssgpt.in
AUTH_DEBUG_RETURN_OTP=false        # never return the OTP in a response
WEB_RESEARCH_DEBUG_DIR=            # empty: no per-post debug traces on disk
DEEPSEEK_API_KEY=<new key>
OPENAI_API_KEY=<new key>
GEMINI_API_KEY=<new key>
```

```bash
chown rssgpt:rssgpt /srv/rssgpt/app/backend/.env && chmod 600 /srv/rssgpt/app/backend/.env
```

**Frontend:** create `/srv/rssgpt/app/frontend/.env.production` as the `rssgpt` user.

```ini
VITE_API_MOCK=false
VITE_GOOGLE_CLIENT_ID=<same as GOOGLE_CLIENT_ID in backend/.env>
```

## 5. Data (on the server)

The data folder is git-ignored. Copy it once from your PC (about 80 MB):

```powershell
cd D:\Comdur\RSS_GPT\backend
tar -czf data.tgz data
scp data.tgz root@<server-ip>:/srv/rssgpt/app/backend/
```

```bash
cd /srv/rssgpt/app/backend && tar -xzf data.tgz && rm data.tgz && chown -R rssgpt:rssgpt data
```

Then **build the BJP corpus once** on the server. It needs the Gemini key, makes about 2,600 embedding calls, and writes to the `rssgpt_bjp` Pinecone namespace.

```bash
cd /srv/rssgpt/app
sudo -u rssgpt /srv/rssgpt/venv/bin/python -m backend.scripts.build_tenant_corpus --channel bjp --dry-run
sudo -u rssgpt /srv/rssgpt/venv/bin/python -m backend.scripts.build_tenant_corpus --channel bjp
```

Alternatively, run the same commands on your PC and copy `backend/data/bjp/` up.

The preference questions are already seeded in the `rssgpt` database. If you ever use a new database, run `python -m backend.scripts.seed_party_questions --apply` and `seed_position_questions --apply`.

## 6. Start it, then turn on HTTPS

```bash
bash /srv/rssgpt/app/deploy/update.sh        # builds the frontend, starts the API
certbot --nginx -d rssgpt.in -d www.rssgpt.in # free HTTPS, renews itself
```

Open `https://rssgpt.in`.

## 7. Check it

```bash
curl -s https://rssgpt.in/api/v1/health/ready      # database_connected: true
curl -s "https://rssgpt.in/api/v1/news/?limit=1" | head -c 300
journalctl -u rssgpt-api -f                       # live API logs
```

In the browser:
1. Sign up with your own phone. The SMS comes through 2Factor.
2. Pick a story and write a post.
3. Confirm "Watch the source video" is **not** shown, and that `https://rssgpt.in/docs` returns 404.

## Updating later

Push from your PC (`git push`), then on the server:

```bash
bash /srv/rssgpt/app/deploy/update.sh
```

## Notes

- **Workers:** `WEB_CONCURRENCY` sets the number of gunicorn workers (default 3 for 4 GB RAM). Each worker loads the retrieval stack into memory. Use 2 on a 2 GB server.
- **Web search:**
  - DuckDuckGo needs no key, but it can rate-limit busy datacenter IPs. If history research comes back empty in the logs, run SearXNG on the server (AmbedkarGPT's `deploy/searxng/docker-compose.yml`, `SEARXNG_URL=http://localhost:8080`).
  - Or set `GOOGLE_CSE_API_KEY` / `GOOGLE_CSE_CX` with `SEARCH_PROVIDER=auto`.
- **News freshness:** news comes from AmbedkarGPT's pipeline. If AmbedkarGPT's worker stops, RSS-GPT's feed goes stale. The feed shows the last `RSSGPT_NEWS_DAYS` days (default 3).
- **Source transcripts:** the transcripts in `backend/data/*_all_transcripts.txt` are a copy taken on 2026-10-25. New stories still generate, from the story text and research. Refresh the copy now and then from AmbedkarGPT, or point `S3_BUCKET` at its artifacts.
- **Backups:** MongoDB Atlas takes care of the database. The only things on the server worth keeping are `backend/.env` and `backend/data/bjp/`.

## Option B: frontend on Vercel, API on the server

If you'd rather host the frontend on Vercel, as AmbedkarGPT does:

1. **Server:** give the API its own subdomain, `api.rssgpt.in`, in the nginx `server_name`. Drop the static `location /` block, keep the `/api/` ones, and set `CORS_ORIGINS=https://rssgpt.in` in the backend `.env`.
2. **Vercel:** import the repo with root directory `frontend`, build command `npm run build` and output `dist`. Add `VITE_API_MOCK=false` and `VITE_GOOGLE_CLIENT_ID` in its environment variables.
3. **`frontend/vercel.json`:** proxies `/api/*` to `https://api.rssgpt.in`, so the browser still calls the same origin. Change the domain there if yours differs.

One catch: Vercel's proxy times out long requests on the free plan, so a slow generation can fail. Option A (everything on one server) doesn't have this limit.
