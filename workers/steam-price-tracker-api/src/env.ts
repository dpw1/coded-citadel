import { originAllowed } from './cors'

export interface Env {
  STEAM_PRICE_TRACKER_KV: KVNamespace
  SUPABASE_URL_STEAM_PRICE_TRACKER: string
  SUPABASE_SERVICE_ROLE_STEAM_PRICE_TRACKER: string
  RESEND_API_KEY_STEAM_PRICE_TRACKER: string
  TURNSTILE_SECRET_STEAM_PRICE_TRACKER: string
  ADMIN_BEARER_TOKEN_STEAM_PRICE_TRACKER: string
  ITAD_API_KEY_STEAM_PRICE_TRACKER?: string
  SITE_ORIGIN_STEAM_PRICE_TRACKER: string
  API_ORIGIN_STEAM_PRICE_TRACKER: string
  FROM_EMAIL_STEAM_PRICE_TRACKER: string
  USER_AGENT_STEAM_PRICE_TRACKER: string
  STRIPE_TEST_MODE?: string
  STRIPE_SECRET_KEY_TEST?: string
  STRIPE_SECRET_KEY_LIVE?: string
  STRIPE_WEBHOOK_SECRET_TEST?: string
  STRIPE_WEBHOOK_SECRET_LIVE?: string
  STRIPE_PRICE_ID_PLUS_MONTHLY?: string
  STRIPE_PRICE_ID_PLUS_MONTHLY_TEST?: string
  STRIPE_PRICE_ID_PLUS_YEARLY?: string
  STRIPE_PRICE_ID_PLUS_YEARLY_TEST?: string
  STRIPE_PRICE_ID_PRO_MONTHLY?: string
  STRIPE_PRICE_ID_PRO_MONTHLY_TEST?: string
  STRIPE_PRICE_ID_PRO_YEARLY?: string
  STRIPE_PRICE_ID_PRO_YEARLY_TEST?: string
  STRIPE_SUCCESS_URL?: string
  STRIPE_CANCEL_URL?: string
  STRIPE_PORTAL_RETURN_URL?: string
  STRIPE_MANAGED_PAYMENTS_ENABLED?: string
}

export function siteOrigin(env: Env) {
  return (env.SITE_ORIGIN_STEAM_PRICE_TRACKER || 'https://codedcitadel.com').replace(/\/$/, '')
}

/** Production site, or the localhost origin that made the request (for local testing). */
export function appOrigin(requestOrigin: string | null | undefined, env: Env) {
  const raw = String(requestOrigin || '').trim().replace(/\/$/, '')
  if (!raw || raw === 'null' || !originAllowed(raw)) return siteOrigin(env)
  return raw
}
