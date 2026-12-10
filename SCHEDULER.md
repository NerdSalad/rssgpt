# The Scheduler

A writer picks a plan, says what news they want and when, pays by the week, the month or the year, and every day at that time
gets the latest stories as ready image cards (their photo and name on them) on WhatsApp or email.

| Plan     | Stories                 | Where               | Times a day | With the card                       | India: week / month / year |
|----------|-------------------------|---------------------|-------------|-------------------------------------|---------------------------------|
| Ek       | 1 (one choice)          | WhatsApp or email   | 1           | the card and its "vistar se" slide | ₹79 / ₹149 / ₹1,490            |
| Do       | 2 (two choices)         | WhatsApp or email   | 1           | two cards, their slides, caption, hashtags | ₹149 / ₹299 / ₹2,990            |
| Sampoorn | every new story (≤12)   | WhatsApp, email, or both | up to 2     | card, "vistar se" slide, caption, hashtags | ₹299 / ₹599 / ₹5,990     |

A year is ten months (two free); a week is about half a month, so four weeks cost about twice a month and a month is plainly the better deal. A paid
schedule keeps its period (the gateways change a plan only within one); to change it, cancel and start again.

Other regions' prices: `backend/services/scheduler_plans.py` (and the same table in
`frontend/src/api/scheduler.js`). The gateway's own plan or price decides what is charged; keep them equal.

## The flow

1. **Entry**: the "शेड्यूलर" tab in the app's nav, and a strip at the top of the feed (closable).
2. **Plans** `/schedule`: the three plans, priced for the region (guessed from the time zone; a region picker shows only in development).
3. **Form** `/schedule/setup`: where (WhatsApp number with permission, or email; both on Sampoorn), what
   (Ek one choice, Do two: whose news, which opposition, national or a state, an issue; Sampoorn filters
   and the slide / caption / hashtags switches), the card's colour and layout, the writer's photo and name,
   and when (half hours, 06:00 to 22:00 IST). A live preview draws the real cards as they fill it in.
   The form is saved as a draft before paying.
4. **Payment** `/schedule/pay`: Razorpay subscription in India (UPI AutoPay, cards, netbanking), Stripe
   Checkout elsewhere. The payment is verified on the server (signature / session) before the schedule starts.
5. **Live** `/schedule/done`: three ticks (paid, channel connected, first delivery) and "send a sample now".
6. **My scheduler** `/schedule`: next delivery, pause (1, 3, 7 days, or until resumed), resume, a sample,
   change where / when / what, move to Sampoorn (charged the difference at once), recent deliveries with
   their status, cancel (runs to the end of the paid month).

States: `draft → pending_payment → active ⇄ paused`, `active → past_due` when a renewal fails (sends for
3 more days), `→ expired` when cancelled and run out or never paid.

## Admins only, for now

The Scheduler is unfinished, so it is open only to admin accounts: the analytics admins (`ANALYTICS_ADMINS`, or
an admin granted on the Analytics page). Everyone else, guests included, sees no Scheduler tab, no strip on the
feed, and is sent from `/schedule` to the feed; the API answers 403 (`backend/services/scheduler_service.py`
`scheduler_open`, the user's `can_schedule`). An admin pays nothing: "Pay" starts the schedule at once
(provider `admin`, a year at a time). Email is live; WhatsApp waits for the Cloud API number (step 3).
`SCHEDULER_OPEN=1` on the Lambda opens it to every signed-up account.

## Setting it up

1. **Razorpay**: make nine plans, one per plan and period (weekly ₹79 / ₹149 / ₹299, monthly ₹149 / ₹299 / ₹599,
   yearly ₹1,490 / ₹2,990 / ₹5,990) and put their ids in `RAZORPAY_PLAN_<EK|DO|SAMPOORN>_<WEEK|MONTH|YEAR>`; the keys in `RAZORPAY_KEY_ID / _SECRET`. Webhook → `https://<api>/api/v1/scheduler/webhooks/razorpay`
   with events `subscription.activated, .charged, .pending, .halted, .cancelled, .completed, .resumed`;
   its secret in `RAZORPAY_WEBHOOK_SECRET`.
2. **Stripe**: a recurring price per plan, region and period (`STRIPE_PRICE_EK_US_WEEK`, `STRIPE_PRICE_DO_UK_YEAR`
   and so on, 72 in all); `STRIPE_SECRET_KEY`.
   Webhook → `https://<api>/api/v1/scheduler/webhooks/stripe` with `checkout.session.completed, invoice.paid,
   invoice.payment_failed, customer.subscription.updated, customer.subscription.deleted`; `STRIPE_WEBHOOK_SECRET`.
3. **WhatsApp Cloud API** (Meta Business): a number, a permanent token (`WHATSAPP_TOKEN`,
   `WHATSAPP_PHONE_NUMBER_ID`), and an approved template with an IMAGE header and one body variable:

       name: rssgpt_daily_image   language: hi   header: IMAGE   body: {{1}}
       footer: रोकने के लिए 'रोकें' लिखें

   Webhook → `https://<api>/api/v1/scheduler/webhooks/whatsapp` (fields `messages`), with
   `WHATSAPP_VERIFY_TOKEN` and the app secret in `WHATSAPP_APP_SECRET`. Delivery statuses (delivered, read,
   failed) update the deliveries; a writer who sends "रोकें" / "STOP" is paused.
4. **Email** uses the SMTP the contact form already uses (`SMTP_*`, `CONTACT_FROM_EMAIL`).
5. **The worker** draws the cards with the app's own canvas code, so it runs where Node and the frontend's
   packages are (as `send_sangh_post.py` does), not in the Lambda. Every 15 minutes:

       */15 * * * *  cd /srv/rssgpt && python -m backend.scripts.run_scheduler >> scheduler.log 2>&1

   `--dry-run` draws and logs what would go, and sends nothing. Each slot is sent once, a story never twice
   to the same schedule; a slot with no new matching story is recorded as skipped.
6. **Local development**: `APP_ENV=development` and `SCHEDULER_DEV_PAYMENTS=1` start a plan without a gateway.

## Privacy

The app keeps the writer's photo on the phone only; the Scheduler needs it on the server to draw the cards,
so the form says so, uploads a smaller copy (`scheduler_photos`) only when the writer adds it, and deletes it
when they remove it. Card and UPI details never reach RSS-GPT (Razorpay / Stripe hold them).

## Files

Backend: `api/v1/scheduler.py`, `schemas/scheduler.py`, `services/scheduler_plans.py`,
`services/scheduler_service.py`, `services/payments.py`, `services/whatsapp_service.py`,
`repositories/scheduler_repo.py`, `scripts/run_scheduler.py`, `scripts/render_schedule_cards.mjs`,
`tests/test_scheduler.py`. Frontend: `pages/Schedule.jsx`, `components/scheduler/*`, `api/scheduler.js`,
`i18n/locales/{hi,en}/scheduler.js`.
