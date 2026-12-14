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
