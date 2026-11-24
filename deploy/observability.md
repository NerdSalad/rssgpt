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
