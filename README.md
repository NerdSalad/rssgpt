# RSS-GPT

RSS-GPT turns the day's news into social media posts written from the BJP's side, in Hindi or English, for X, Instagram, WhatsApp and Facebook.

It is AmbedkarGPT's post generator, ported and reversed. In AmbedkarGPT the BJP is the opposition; here it is the writer's own party, and Congress and the Samajwadi Party are the opposition.

| Part | Where | Stack |
|---|---|---|
| Web app | `frontend/` | React 19, Vite, Tailwind 4, React Router 7, i18next (Hindi default) |
| API | `backend/` | FastAPI, MongoDB, Pinecone, DeepSeek with OpenAI and Gemini fallbacks |

## Run it locally

Run both commands from the repository root:

```bash
# API at http://localhost:8000/api/v1 (docs at /docs)
backend/.venv/Scripts/python -m uvicorn backend.main:app --reload --port 8000

# Web app at http://localhost:5173 (proxies /api to :8000)
cd frontend && npm run dev
```

To set up from scratch, run `python -m venv backend/.venv`, then `backend/.venv/Scripts/pip install -r backend/requirements-api.txt`, then `npm ci` in `frontend/`.

To test without sending real SMS, start the API with `AUTH_DEBUG_RETURN_OTP=true TWOFACTOR_API_KEY=`. The code then comes back in the `/auth/otp/send` response instead of being sent.

## Configuration

`backend/.env` was copied from AmbedkarGPT's (not committed) and changed in these ways:
- **AI keys:** `DEEPSEEK_API_KEY`, `OPENAI_API_KEY` and `GEMINI_API_KEY` are blank. Add the new RSS-GPT keys here.
- **Database:**
  - `MONGODB_DATABASE=rssgpt` holds users, sessions and posts, on the same cluster as AmbedkarGPT.
  - `NEWS_MONGODB_DATABASE` points at AmbedkarGPT's database. News is read from there and never written, so AmbedkarGPT's pipeline keeps it fresh.
- **Login tokens:** `JWT_SECRET` is new.
- **RSS-GPT switches:** `RSSGPT_OWN_PARTY=bjp` and `RSSGPT_RAG_TENANT=bjp`. The rest of these switches live in `backend/rssgpt.py`.

## Before the first real post

1. **Add the three AI keys** to `backend/.env`.
2. **Build the BJP corpus.** It's embedded with Gemini and upserted into the `rssgpt_bjp` Pinecone namespace, which is separate from AmbedkarGPT's. The build makes about 2,600 embedding calls.
   ```bash
   backend/.venv/Scripts/python -m backend.scripts.build_tenant_corpus --channel bjp --dry-run
   backend/.venv/Scripts/python -m backend.scripts.build_tenant_corpus --channel bjp
   ```
   Until it's built, posts are written from the story's own transcript and research only.
3. **Replace the placeholder prompts** in `backend/prompts/` (see `backend/prompts/README.md`).

## What changed from AmbedkarGPT's backend

- **Sides swapped.** The tenants, prompt selection, research stance, default writer profile and role guidance are all reversed. Everything that decides a side is in `backend/rssgpt.py`, `config/tenants.json` and the prompts.
- **Removed:** BhimBot/chat, Ambedkar Memgraph grounding, radio, Reddit, contact, the questionnaire and the worker.
- **Passwordless auth.** `POST /auth/otp/send` and `POST /auth/otp/verify`, plus Google with an ID token. A session is issued only after the code is checked. AmbedkarGPT's `send-phone-otp` issues one before the check.
- **No vector writes from the API.** It never builds or upserts vectors. AmbedkarGPT's API rebuilds into the shared index's default namespace when its chunks file is missing.

## License

The code is released under the [MIT License](LICENSE).

The MIT License covers the code only. The leaders' photos, party names, logos and symbols in `frontend/public` (see the `CREDITS.txt` files there) belong to their owners and are not licensed under MIT.
