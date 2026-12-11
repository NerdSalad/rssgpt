# RSS-GPT: notes for AI coding tools

RSS-GPT is the BJP-side post generator. The web app is in `frontend/` (React 19, Vite, Tailwind 4, i18next, Hindi by default). The API is in `backend/` (FastAPI, MongoDB, Pinecone, and DeepSeek with OpenAI and Gemini as fallbacks). `README.md` covers setup and `DEPLOY.md` covers the deploy. These rules apply to Claude Code, Codex, Antigravity and any other tool working in this repo.

## Every push to `main` goes live

There are no PRs for now: fixes go straight to `main`. A push redeploys the API (GitHub Actions, then the Lambda `rssgpt-api` in ap-south-1) and the web app (Vercel). Run these first, from the repository root:

```bash
backend/.venv/Scripts/python -m pytest backend/tests -c backend/pytest.ini -q   # no Mongo or keys needed
cd frontend && npm run lint && npm run build                                      # lint is oxlint
```

## Commits

- Don't credit Claude or any other AI anywhere: no `Co-Authored-By: Claude` and no "Generated with …" line, in commits or PRs. The same goes for the sibling repos (`D:\Comdur\Ambedkar Gpt`, `D:\Comdur\rssgpt-ml`).
- Write the message in plain words about what changed for the user, as earlier commits do.
- Don't rewrite pushed history.

## Ask before you change

- **AWS:** Lambda, ECR, S3, EventBridge, IAM and anything else on AWS, and the Windows scheduled tasks (`D:\Comdur\rssgpt-tasks\*.cmd`). Ask before changing any of them. Never stop or delete an AWS resource without the owner's go-ahead.
- **Cost:** the AWS bill is being held to about $9 a month. Before any change to infrastructure, schedules, memory size, or how many LLM or API calls a request makes, estimate the monthly USD cost with the arithmetic. If it rises by more than about $1 a month, or adds anything always-on, ask first and offer a cheaper option. Avoid NAT Gateway, load balancers, Elastic IPs, and a Lambda attached to a VPC.
- **Secrets:** `backend/.env` holds every key. It is not committed; don't print or commit its values.

## Data rules

- **News database:** AmbedkarGPT's news database (`NEWS_MONGODB_DATABASE`) is read-only from here. Write only to RSS-GPT's own database (`rssgpt`).
- **Sangh (swayamsevak) feed:** stays non-political: no party, election, vote or politician. Keep it separate from the party feed.
- **YouTube:** when YouTube refuses requests, wait. Don't get around a block with a VPN, proxy or cookies. The AmbedkarGPT news watcher shares the IP and comes first.

## Code habits

- **No mass reformatting:** don't run Prettier or another formatter over whole files. It hides real changes in huge diffs.
- **No BOM:** save JSON and other config files as UTF-8 without a BOM. A BOM once stopped the news watcher for 41 hours.
- **i18n:** user-facing text lives in `frontend/src/i18n/locales/{hi,en}/`. Add both languages.
- **Old phones:** frontend regexes must not use lookbehind (`(?<=`, `(?<!`); older iOS Safari can't run them.
