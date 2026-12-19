# Steam Price Tracker — dedicated Supabase

Use a **separate** Supabase project from image-search, YFP, IVD, etc.

## Schema

Run [`steam-price-tracker.sql`](./steam-price-tracker.sql) in that project’s SQL Editor (new projects).

If the project already ran an older schema (one alert per email, unique per game/kind), run [`steam-price-tracker-migrate-multi.sql`](./steam-price-tracker-migrate-multi.sql) as well.

Price change history (starting price + later ups/downs on My alerts): run [`steam-price-tracker-migrate-price-history.sql`](./steam-price-tracker-migrate-price-history.sql) if `price_history` is missing. The Worker cron writes rows when Steam's price or discount changes.

RLS is on. There are **no anon policies**. The Worker uses the service role. After create, ensure grants (included at end of `steam-price-tracker.sql`):

```sql
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
```

## `tracker_whitelist`

Emails in **`tracker_whitelist`** bypass the default cap of **3** live alerts. Manage via Worker admin API or SQL. Seed includes `possesswithin@gmail.com`.

## Worker secrets (never `VITE_`)

Set on the `steam-price-tracker-api` Worker / `.dev.vars`:

```
SUPABASE_URL_STEAM_PRICE_TRACKER=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_STEAM_PRICE_TRACKER=eyJ...
RESEND_API_KEY_STEAM_PRICE_TRACKER=
TURNSTILE_SECRET_STEAM_PRICE_TRACKER=
ADMIN_BEARER_TOKEN_STEAM_PRICE_TRACKER=
# Static secret (not a JWT). Put the same value in gitignored admin/spt-admin-secrets.local.js
# so the file:// admin panel does not depend on sessionStorage.
ITAD_API_KEY_STEAM_PRICE_TRACKER=
STRIPE_TEST_MODE=true
STRIPE_SECRET_KEY_TEST=
STRIPE_SECRET_KEY_LIVE=
STRIPE_WEBHOOK_SECRET_TEST=
STRIPE_WEBHOOK_SECRET_LIVE=
STRIPE_PRICE_ID_PLUS_MONTHLY_TEST=
STRIPE_PRICE_ID_PLUS_YEARLY_TEST=
STRIPE_PRICE_ID_PRO_MONTHLY_TEST=
STRIPE_PRICE_ID_PRO_YEARLY_TEST=
STRIPE_PRICE_ID_PLUS_MONTHLY=
STRIPE_PRICE_ID_PLUS_YEARLY=
STRIPE_PRICE_ID_PRO_MONTHLY=
STRIPE_PRICE_ID_PRO_YEARLY=
```

Subscriptions: run [`steam-price-tracker-migrate-stripe.sql`](./steam-price-tracker-migrate-stripe.sql), then `wrangler secret put` the Stripe keys. Webhook URL:

`https://steam-price-tracker-api.codedcitadel-51b.workers.dev/stripe/webhook`

Success returns to `/tools/steam-price-tracker?session_id=…` (not `/success`) so billing localStorage stays on that route.

`FROM_EMAIL` and origins are in `wrangler.toml` vars.

## Public site (repo `.env`)

```
VITE_STEAM_PRICE_TRACKER_API_URL=https://steam-price-tracker-api.YOUR_ACCOUNT.workers.dev
VITE_TURNSTILE_SITE_KEY_STEAM_PRICE_TRACKER=
```

GitHub Pages: same keys as repository secrets for the deploy workflow.

Do not set `VITE_SUPABASE_*` for this tool. The browser never talks to this Supabase project.