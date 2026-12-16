# steam-price-tracker-api

Cloudflare Worker for the Steam Price Tracker SaaS. Isolated accounts — see `supabase/README-steam-price-tracker.md`.

```
npm install
cp .dev.vars.example .dev.vars
npm test
npx wrangler dev
```

Health: `GET /` → `{ ok: true }`.

Stripe (no login): `POST /stripe/checkout-create`, `/checkout-fulfill`, `/license-sync`, `/portal`, `/webhook`. SQL: `supabase/steam-price-tracker-migrate-stripe.sql`.
