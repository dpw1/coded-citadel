import type { Env } from './env'

export async function sb(
  env: Env,
  path: string,
  init: RequestInit & { prefer?: string } = {},
) {
  const base = env.SUPABASE_URL_STEAM_PRICE_TRACKER?.trim().replace(/\/$/, '')
  const key = env.SUPABASE_SERVICE_ROLE_STEAM_PRICE_TRACKER?.replace(/[\r\n]/g, '').trim()
  if (!base || !key) throw new Error('Supabase is not configured for Steam Price Tracker')
  const headers: Record<string, string> = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  }
  if (init.prefer) headers.Prefer = init.prefer
  const extra = init.headers as Record<string, string> | undefined
  if (extra) Object.assign(headers, extra)
  const req: RequestInit = {
    method: init.method || 'GET',
    headers,
  }
  if (init.body != null) req.body = init.body
  const res = await fetch(`${base}/rest/v1/${path}`, req)
  const text = await res.text()
  let json: unknown = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = text
  }
  if (!res.ok) {
    throw new Error(`supabase ${res.status}: ${text.slice(0, 180)}`)
  }
  return json
}
