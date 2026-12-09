# Deploying RSS-GPT (serverless: AWS Lambda + Vercel)

This is the same stack AmbedkarGPT runs on, in the same AWS account and region (`ap-south-1`):

```
browser ──▶ Vercel (rssgpt.in)                  the React app, built by Vercel
   │
   └──────▶ Lambda Function URL                 the API (FastAPI + Mangum), image from ECR
              rssgpt-api  (2048 MB, 180 s)
                ├─ MongoDB Atlas   rssgpt db (users, posts) + AmbedkarGPT news (read-only)
                ├─ Pinecone        rssgpt_bjp namespace
                ├─ S3              AmbedkarGPT's fresh channel transcripts (read-only)
                ├─ DeepSeek / OpenAI / Gemini, 2Factor SMS, Gmail SMTP
                └─ DuckDuckGo      web + history research
```

**Why a Function URL and not API Gateway.** API Gateway stops every request at 30 s. A post with live web research and history research takes 30–90 s. AmbedkarGPT moved to a Function URL for the same reason (see `backend/main_lambda.py`).

| What | Where | Deployed by |
|---|---|---|
| API image | ECR `rssgpt-api` | `.github/workflows/deploy-lambda.yml` on push to `main` |
| API function | Lambda `rssgpt-api` + Function URL | same workflow; created on its first run |
| Data (transcripts, corpora, graphs) | S3 `s3://<bucket>/rssgpt/data/` | you, with `aws s3 sync`. CI bakes it into the image. |
| Secrets | the Lambda's environment variables | you, once, with `deploy/lambda_env.py` |
| Frontend | Vercel project `rssgpt` (rssgpt.vercel.app) | Vercel's GitHub integration, on every push to `main` |

Everything below is run from `D:\Comdur\RSS_GPT` in **Git Bash**, with the AWS CLI logged in to AmbedkarGPT's account. Replace `ACCOUNT` with the AWS account id and `BUCKET` with AmbedkarGPT's bucket (`S3_BUCKET` in `backend/.env`).

---

## 1. GitHub repository

Create a **private** repo (in the same organisation as AmbedkarGPT), then:

```bash
git checkout -b main && git merge redesign/saffron-broadsheet
git remote add origin https://github.com/<org>/rssgpt.git
git push -u origin main      # the first workflow run fails until steps 2-5 are done; that is expected
```

`.env`, `backend/data` and the venv are git-ignored, so no secrets or data are pushed.

## 2. AWS: ECR repo, roles (one time)

```bash
REGION=ap-south-1; ACCOUNT=<id>; BUCKET=<ambedkargpt bucket>

# Image registry. Every deploy pushes a full image (dependencies + backend/data),
# and ECR bills for every one it keeps, so keep only the 5 newest: the live
# image plus 4 to roll back to. Without it the account's registries reached
# ~114 GB in Nov 2026 (~$11/month) before being cleaned by hand.
aws ecr create-repository --repository-name rssgpt-api --region $REGION
aws ecr put-lifecycle-policy --repository-name rssgpt-api --region $REGION \
  --lifecycle-policy-text file://deploy/ecr-lifecycle-policy.json

# The Lambda's own role: CloudWatch logs + read AmbedkarGPT's channel transcripts
aws iam create-role --role-name rssgpt-api-role --assume-role-policy-document '{
  "Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
aws iam attach-role-policy --role-name rssgpt-api-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
sed "s/BUCKET/$BUCKET/g" deploy/lambda-exec-policy.json > /tmp/exec.json
aws iam put-role-policy --role-name rssgpt-api-role --policy-name rssgpt-read-transcripts --policy-document file:///tmp/exec.json
```

**The GitHub deploy role.** AmbedkarGPT already has an OIDC role for GitHub Actions (its `AWS_ROLE_ARN` secret). Either:
- **Reuse it:** add the new repo to its trust policy condition (`"token.actions.githubusercontent.com:sub": ["repo:<org>/ambedkargpt:*", "repo:<org>/rssgpt:*"]`), and attach this extra policy:
  ```bash
  sed -e "s/ACCOUNT/$ACCOUNT/g" -e "s/BUCKET/$BUCKET/g" deploy/github-deploy-policy.json > /tmp/gh.json
  aws iam put-role-policy --role-name <ambedkargpt-github-role> --policy-name rssgpt-deploy --policy-document file:///tmp/gh.json
  ```
- **Or create a separate role:** the same trust policy, naming only `repo:<org>/rssgpt:*`, with that policy attached.

## 3. Data to S3

The data is git-ignored, so it goes to S3, and the workflow copies it into every image:

```bash
aws s3 sync backend/data s3://$BUCKET/rssgpt/data --exclude "*.tgz" --exclude "*/checkpoints/*"
```

Run this again whenever the data changes (for example after step 4).

## 4. BJP corpus (once, when the AI keys arrive)

First put the new keys in your local `backend/.env`. Then run this on your PC. It makes about 2,600 Gemini embedding calls and writes to the `rssgpt_bjp` Pinecone namespace and to `backend/data/bjp/`.

```bash
backend/.venv/Scripts/python -m backend.scripts.build_tenant_corpus --channel bjp --dry-run
backend/.venv/Scripts/python -m backend.scripts.build_tenant_corpus --channel bjp
aws s3 sync backend/data s3://$BUCKET/rssgpt/data --exclude "*.tgz" --exclude "*/checkpoints/*"
```

The preference questions are already in the `rssgpt` database.

## 5. GitHub settings → Secrets and variables → Actions

| Kind | Name | Value |
|---|---|---|
| Secret | `AWS_ROLE_ARN` | the OIDC role from step 2 |
| Secret | `ECR_REGISTRY` | `ACCOUNT.dkr.ecr.ap-south-1.amazonaws.com` |
| Secret | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | step 7 |
| Variable | `RSSGPT_DATA_S3` | `s3://BUCKET/rssgpt/data` |
| Variable | `LAMBDA_EXEC_ROLE_ARN` | `arn:aws:iam::ACCOUNT:role/rssgpt-api-role` |
| Variable | `LAMBDA_FUNCTION_URL` | add it after step 6, for the smoke test |

Then **Actions → Deploy Lambda → Run workflow**. The first run:
1. builds the image;
2. **creates** the `rssgpt-api` Lambda and its **Function URL**, which is printed in the run summary.

## 6. The Lambda's environment (secrets)

```bash
python deploy/lambda_env.py backend/.env --origin https://rssgpt.in > deploy/lambda-env.local.json
aws lambda update-function-configuration --function-name rssgpt-api --environment file://deploy/lambda-env.local.json
rm deploy/lambda-env.local.json
```

The script copies your `.env` and forces the production settings:
- `APP_ENV=production`, which hides source videos and `/docs`;
- `AUTH_DEBUG_RETURN_OTP=false`;
- no debug traces;
- caches in `/tmp`;
- `CORS_ORIGINS` set to your domain, with and without `www`.

It refuses to run if a required key is missing, and it checks Lambda's 4 KB environment limit (the current file uses about 1.7 KB).

**Do not turn on CORS in the Function URL settings.** FastAPI answers CORS, and two sets of CORS headers break the browser. To match AmbedkarGPT, you can keep the values in SSM under `/rssgpt/prod/` as well.

Check:
```bash
URL=$(aws lambda get-function-url-config --function-name rssgpt-api --query FunctionUrl --output text)
curl -s ${URL}api/v1/health/ready        # database_connected: true
curl -s "${URL}api/v1/news/?limit=1" | head -c 300
curl -s -o /dev/null -w "%{http_code}\n" ${URL}docs     # 404 in production
```

Now set the `LAMBDA_FUNCTION_URL` variable in GitHub (step 5).

**Sentinel (the social team's narrative tool, a separate app)** calls `POST /api/v1/sentinel/query` with an `X-API-Key` header. Only the key's SHA-256 hash is kept here, as `SENTINEL_API_KEY_SHA256` in `.env` (and so in the Lambda's environment). Without it, the endpoint answers 503. To change the key, make a new one, put its hash here and the key itself in Sentinel's `RSSGPT_API_KEY`. The endpoint answers only from the BJP topic cards, at 30 calls a minute per container. It searches them with a text index that is not created by default (it took ~18 MB of the free cluster); until it exists the endpoint answers 503. When Sentinel goes live, create it once in `mongosh`: `db.topic_cards.createIndex({headline: "text", summary: "text", note: "text", hashtags: "text"}, {name: "idx_topic_cards_text", default_language: "none", weights: {headline: 4, hashtags: 3, summary: 2, note: 1}})`.

## 7. Frontend on Vercel

> **Live setup:** the project was imported from GitHub (`NerdSalad/rssgpt`, root `frontend`), so every push deploys. The API address and Google client id are in `frontend/.env.production` (public values, committed). A variable set in the Vercel dashboard overrides the file.

1. **Create the project.** Vercel → Add New → Project → import the repo. Set **Root Directory** to `frontend`, framework **Vite**, build `npm run build`, output `dist`.
2. **Set the environment variables** (Settings → Environment Variables, Production and Preview):

   | Name | Value |
   |---|---|
   | `VITE_API_BASE` | `<Function URL>api/v1`, e.g. `https://abc123.lambda-url.ap-south-1.on.aws/api/v1` |
   | `VITE_API_MOCK` | `false` |
   | `VITE_GOOGLE_CLIENT_ID` | same as `GOOGLE_CLIENT_ID` in `backend/.env` |
3. **Connect the CLI deploys.** Settings → General gives the **Project ID**, and Account Settings gives the **Vercel ID** (org). Create a token at vercel.com/account/tokens. Put all three in GitHub secrets (step 5).

   Like AmbedkarGPT, deploys go through the CLI from GitHub Actions. That works on the Hobby plan with a private org repo.
4. **Add the domain.** Settings → Domains → add `rssgpt.in` and `www.rssgpt.in`, then set the DNS records Vercel shows.

   Then switch the share card to the domain: in `frontend/index.html`, change **both** `og:image` and `twitter:image` from `https://rssgpt.vercel.app/brand/og-image.png` to `https://rssgpt.in/brand/og-image.png`. After that deploy, open the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/), enter `https://rssgpt.in` and press **Scrape Again**, otherwise WhatsApp and Facebook keep showing the old cached card.
5. **Run the workflow:** Actions → Deploy Frontend → Run workflow.

`frontend/vercel.json` sends every path to `index.html` (single-page app). The browser calls the Function URL directly, and CORS comes from step 6.

**Preview deploys:** pull-request previews get a `*.vercel.app` URL. Add it to `CORS_ORIGINS` (rerun step 6 with an extra `--origin`) if previews should reach the API.

## 8. Outside services

- **Google Cloud Console → OAuth client → Authorised JavaScript origins:** add `https://rssgpt.in` and `https://www.rssgpt.in`.
- **MongoDB Atlas:** Lambda has no fixed IP. AmbedkarGPT's Lambda already reaches this cluster, so its network access rule covers RSS-GPT too.
- **2Factor SMS / Gmail SMTP:** these use the same keys as AmbedkarGPT, and nothing needs changing.

## 9. Test it end to end

On `https://rssgpt.in`:
1. Sign up with your own phone. The code arrives by SMS through 2Factor.
2. Choose a role and an area.
3. Pick a story and write a post. The first one after a deploy is slower, because the cold start loads the corpus.
4. Confirm there is no "Watch the source video" link.

Logs:
```bash
aws logs tail /aws/lambda/rssgpt-api --follow
```

Look for the `[generate]`, `[retrieval] tenant=bjp using its own corpus`, `[research]`, `[history]` and `[context]` lines.

## Day to day

- **Code:** `git push` to `main`. The API redeploys if `backend/` changed, and the frontend redeploys if `frontend/` changed.
- **Data:** `aws s3 sync` (step 3), then re-run Deploy Lambda.
- **A secret:** edit `backend/.env`, then repeat step 6.
- **Rollback:** `aws lambda update-function-code --function-name rssgpt-api --image-uri <ECR_REGISTRY>/rssgpt-api:<older sha>`. Only the 5 newest images exist (`deploy/ecr-lifecycle-policy.json`), so roll back to one of those.

## Notes

- **Cold starts:** the first request on a new Lambda instance loads the BJP corpus (a few seconds). The `/write` page calls `GET /api/v1/posts/warm` when it opens, so the post itself doesn't pay for it.
- **News** comes from AmbedkarGPT's worker (EventBridge → Batch). If that stops, RSS-GPT's feed stops too. The feed shows the last `RSSGPT_NEWS_DAYS` days (default 3); each party also keeps its newest 12 stories per scope (national, state) however old (`RSSGPT_FEED_KEEP`), so a slow channel such as the SP never leaves its feed empty.
  - The job is the EventBridge Scheduler schedule `ambedkargpt-research-hourly` (`cron(20 * * * ? *)`), which submits job definition `ambedkargpt-research` to queue `ambedkargpt-worker-queue`. **Keep it enabled even when AmbedkarGPT itself is switched off:** it was disabled on 24 Nov 2026 to save cost and RSS-GPT's party feed went empty three days later. The radio schedules (`ambedkargpt-radio-*`) are not used by RSS-GPT and can stay disabled.
  - `ambedkargpt-research` pins an older `ambedkargpt-worker` image than `ambedkargpt-worker` does, so a count-based ECR lifecycle policy on that repository would delete the image the news job runs on. Do not add one until the research job definition follows the newest image.
  - The queue runs on Fargate Spot first (`ambedkargpt-compute-env-spot`, about 70% cheaper) with the on-demand `ambedkargpt-compute-env` second. If jobs sit in `RUNNABLE`, go back to on-demand: `aws batch update-job-queue --job-queue ambedkargpt-worker-queue --compute-environment-order order=1,computeEnvironment=ambedkargpt-compute-env`.
- **Source transcripts** come from AmbedkarGPT's S3 state (`state/channels/*/master.txt`). The Lambda refreshes them into `/tmp`, so new stories have their speaker's words.
- **Web search** uses DuckDuckGo with no key, but it may rate-limit AWS IPs. If the logs show `[history] 0 search(es)` or empty results, set `GOOGLE_CSE_API_KEY` + `GOOGLE_CSE_CX` (step 6), or point `SEARXNG_URL` at a SearXNG instance.
- **Cost:** Lambda is billed per request (2 GB × ~60 s a post ≈ ₹0.15 a post at list price, with a free tier). Vercel Hobby is free. ECR and S3 add a few rupees a month. Most of the AWS bill is the news worker above (Fargate), not this API: November 2026 was $31.94, about $11 of it Fargate and $9 ECR images that had piled up to ~114 GB.
