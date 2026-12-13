# steam-price-tracker-api

Cloudflare Worker for the Steam Price Tracker SaaS. Isolated accounts — see `supabase/README-steam-price-tracker.md`.

```
npm install
cp .dev.vars.example .dev.vars
npm test
npx wrangler dev
```

Health: `GET /` → `{ ok: true }`.
