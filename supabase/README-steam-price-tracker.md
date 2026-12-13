# Steam Price Tracker — dedicated Supabase

Use a **separate** Supabase project from image-search, YFP, IVD, etc.

## Schema

Run [`steam-price-tracker.sql`](./steam-price-tracker.sql) in that project’s SQL Editor.

RLS is on. There are **no anon policies**. The Worker uses the service role.

## Worker secrets (never `VITE_`)

Set these on the `steam-price-tracker-api` Worker / `.dev.vars`:

```
SUPABASE_URL_STEAM_PRICE_TRACKER=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_STEAM_PRICE_TRACKER=eyJ...
RESEND_API_KEY_STEAM_PRICE_TRACKER=
TURNSTILE_SECRET_STEAM_PRICE_TRACKER=
ADMIN_BEARER_TOKEN_STEAM_PRICE_TRACKER=
ITAD_API_KEY_STEAM_PRICE_TRACKER=
```

## Public site (repo `.env`)

```
VITE_STEAM_PRICE_TRACKER_API_URL=https://steam-price-tracker-api.YOUR_ACCOUNT.workers.dev
VITE_TURNSTILE_SITE_KEY_STEAM_PRICE_TRACKER=
```

Do not set `VITE_SUPABASE_*` for this tool. The browser never talks to this Supabase project.
