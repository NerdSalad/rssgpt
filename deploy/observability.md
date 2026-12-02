# RSS-GPT observability

## Grafana

Grafana reads the AWS Lambda and Function URL metrics already published to CloudWatch. The dashboard covers requests, HTTP 4xx and 5xx responses, request latency, Lambda p95 duration, invocation errors, and throttles.

1. Add an **Amazon CloudWatch** data source to Grafana. Set its default region to `ap-south-1`, or the region of the Lambda you want to monitor.
2. For Grafana Cloud, select **Grafana Assume Role**. Create a dedicated AWS role using the Grafana account ID and external ID displayed in the data source settings. Attach [grafana-cloudwatch-policy.json](grafana-cloudwatch-policy.json) to that role and enter its ARN in Grafana. For an existing CloudWatch data source, the role needs `cloudwatch:ListMetrics` and `cloudwatch:GetMetricData`.
3. Go to **Dashboards → New → Import**, upload [grafana-rssgpt-api.json](grafana-rssgpt-api.json), and select the CloudWatch data source. The Lambda function defaults to `rssgpt-api`.
4. Call the deployed API's `/api/v1/health/live` endpoint, then check **API requests** after CloudWatch publishes the metric. Error panels depend on the corresponding events occurring.

[CloudWatch data source setup](https://grafana.com/docs/grafana/latest/datasources/aws-cloudwatch/configure/) · [Grafana AWS role setup](https://grafana.com/docs/grafana/latest/datasources/aws-cloudwatch/aws-authentication/)

## PostHog

Set `VITE_POSTHOG_PROJECT_TOKEN` to the public project token and `VITE_POSTHOG_HOST` to the project's HTTPS ingestion origin in Vercel, then rebuild the frontend. PostHog Cloud uses `https://us.i.posthog.com` or `https://eu.i.posthog.com`. Use `frontend/.env.local` to enable it for a local build. A blank token or `VITE_API_MOCK=true` disables capture.

Open a page and check **Activity** in PostHog for `$pageview`. Then try the guest or draft flow to check the corresponding events. The app sends these events after a successful API response.

| Flow | Events |
| --- | --- |
| OTP | `otp_requested`, `otp_verified` |
| Sign-in | `password_signed_in`, `google_signed_in`, `guest_session_started` |
| Drafts | `draft_generated`, `draft_refined`, `draft_translated` |

Page views contain the site origin and a known route path. Events share a random tab-scoped ID and omit account IDs, form fields, post content, and query strings. PostHog receives events with person profiles and GeoIP enrichment disabled. Set **Discard client IP data** in the PostHog project settings to exclude raw IP data from stored events.

[PostHog capture API](https://posthog.com/tutorials/api-capture-events) · [PostHog data storage settings](https://posthog.com/docs/privacy/data-storage)

## Product analytics and the Meta Pixel

RSS-GPT counts its own usage (the **Analytics** page, `/analytics`) and, separately, sends a few conversion events to Meta through the Pixel in the browser and the Conversions API on the server. Code: `backend/services/analytics_service.py`, `backend/api/v1/analytics.py`, `frontend/src/analytics/`, `frontend/src/pages/Analytics.jsx`.

**Consent.** Nothing is tracked until the visitor chooses in the banner: *usage numbers* (our own events, kept in `analytics_events` for 400 days) and *Meta advertising* (needs the first). A signed-in account can also turn tracking off for itself on every device (Analytics → My data). The older visit beacon (`/track/visit`) now waits for the same consent.

**What Meta receives.** Only `PageView`, `CompleteRegistration` (a new account), `Lead` (contact or join form) and `Donate` (donation form), each with the address and browser of the request, the Pixel's `_fbp` / `_fbc` cookies and the page address without its query string. Never names, emails, phones, post text, news content or account ids. Logins, feed use and feature use stay internal.

**One event, counted once.** The browser fires the Pixel event with `eventID` and posts the same id to `/analytics/event`; the server sends it to the Conversions API with the same `event_id`, so Meta deduplicates them. The server stores each event id once (`analytics_events.event_id` is unique) and sends each to Meta once (`meta_sent`).

**Roles.** *Admin*: an email or phone in `ANALYTICS_ADMINS`, or an account an admin made admin. Sees everything, changes the Meta settings, gives and removes access, reads the audit log (`analytics_audit`). *Viewer*: given read access by an admin; sees the dashboard. *Everyone else*: their own events and privacy choice.

### Server environment (Lambda)

| Variable | Needed | What |
| --- | --- | --- |
| `ANALYTICS_ADMINS` | yes | Comma-separated emails or phones of the first admins, e.g. `you@example.com,+919876543210`. |
| `INTEGRATION_TOKEN_KEY` | to save the token in the settings page | Fernet key; the Conversions API token is stored encrypted with it. |
| `META_CAPI_ACCESS_TOKEN` | if the token is not saved in settings | The Conversions API access token. |
| `META_PIXEL_ID`, `META_DATASET_ID` | optional | Defaults for the settings page. |
| `META_GRAPH_VERSION` | optional | Graph API version, default `v21.0`. |

The frontend needs nothing new: it reads the Pixel id from `/analytics/public-config`, which never includes the token.

### Meta Events Manager

1. Events Manager → **Connect data sources → Web** → create a dataset (Pixel). Note its **ID** (the Pixel ID and the dataset ID are the same number for a web Pixel).
2. In the dataset's **Settings → Conversions API → Generate access token**. Copy it once.
3. In RSS-GPT, **Analytics → Meta**: enter the Pixel ID and dataset ID, paste the token, tick *Send events to Meta*, save. Press **Check connection**: it should say *Connected*.
4. Events Manager → **Test events** → copy the **Test Event Code**, put it in *Test Event Code*, save, press **Send a test event**: a `PageView` appears under Test events within a minute. Open the site in another tab, allow all in the banner: its browser and server `PageView` appear together, marked *Deduplicated*.
5. Clear the Test Event Code and save (while it is set, every event is a test event).
6. Under **Settings → Event setup**, leave automatic event setup off (the site sends its own events), and in Business settings set the data-use terms. Meta's Business Tools terms require the disclosure the consent banner gives.

### Checking delivery

The **Overview** tab shows *Meta (sent by us)*: the connection, the last event Meta accepted, events sent and failed in the period, and recent errors with Meta's message. Events Manager → **Overview** shows *Received* and *Deduplicated* counts per event; **Diagnostics** lists Meta's own warnings.
