import type { Env } from './env'
import { jsonResponse } from './cors'
import { sb } from './supabase'
import { getCircuitSnapshot } from './steam/circuit'
import { runCron } from './cron'
import { maskEmail } from './alerts'

async function timingSafeEqual(a: string, b: string) {
  const enc = new TextEncoder()
  const aa = enc.encode(a)
  const bb = enc.encode(b)
  if (aa.length !== bb.length) {
    crypto.subtle.digest('SHA-256', aa)
    return false
  }
  const subtle = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (a: BufferSource, b: BufferSource) => boolean
  }
  if (typeof subtle.timingSafeEqual === 'function') {
    return subtle.timingSafeEqual(aa, bb)
  }
  let diff = 0
  for (let i = 0; i < aa.length; i += 1) diff |= aa[i] ^ bb[i]
  return diff === 0
}

export async function requireAdmin(request: Request, env: Env, origin: string | null) {
  const header = request.headers.get('Authorization') || ''
  const token = header.replace(/^Bearer\s+/i, '')
  const expected = env.ADMIN_BEARER_TOKEN_STEAM_PRICE_TRACKER || ''
  if (!expected || !(await timingSafeEqual(token, expected))) {
    return jsonResponse({ error: 'Unauthorized' }, 401, origin)
  }
  return null
}

async function audit(env: Env, action: string, target?: string) {
  await sb(env, 'admin_audit_log', {
    method: 'POST',
    body: JSON.stringify({ action, target: target || null }),
  })
}

export async function handleAdmin(request: Request, env: Env, origin: string | null, path: string) {
  const denied = await requireAdmin(request, env, origin)
  if (denied) return denied

  if (path === '/v1/admin/health' && request.method === 'GET') {
    const runs = (await sb(env, 'cron_runs?select=*&order=id.desc&limit=10')) as unknown[]
    return jsonResponse({ runs, circuit: await getCircuitSnapshot(env) }, 200, origin)
  }

  if (path === '/v1/admin/funnel' && request.method === 'GET') {
    const created = (await sb(env, 'alerts?select=id,status,created_at')) as Array<{
      status: string
    }>
    const counts = { created: created.length, pending: 0, active: 0, triggered: 0 }
    for (const a of created) {
      if (a.status === 'pending') counts.pending += 1
      if (a.status === 'active') counts.active += 1
      if (a.status === 'triggered') counts.triggered += 1
    }
    return jsonResponse(counts, 200, origin)
  }

  if (path === '/v1/admin/alerts' && request.method === 'GET') {
    const rows = (await sb(
      env,
      'alerts?select=id,status,kind,threshold_cents,threshold_percent,country_code,created_at,appid,subscribers(email),apps(name)&order=created_at.desc&limit=200',
    )) as Array<{
      id: string
      status: string
      kind: string
      threshold_cents: number | null
      threshold_percent: number | null
      country_code: string
      created_at: string
      appid: number
      subscribers: { email: string }
      apps: { name: string }
    }>
    const appids = [...new Set(rows.map((r) => r.appid))]
    const priceByKey = new Map<
      string,
      { currency: string; final_cents: number | null; checked_at: string }
    >()
    if (appids.length) {
      const prices = (await sb(
        env,
        `app_prices?appid=in.(${appids.join(',')})&select=appid,country_code,currency,final_cents,checked_at`,
      )) as Array<{
        appid: number
        country_code: string
        currency: string
        final_cents: number | null
        checked_at: string
      }>
      for (const p of prices) {
        priceByKey.set(`${p.appid}:${p.country_code}`, p)
      }
    }
    const ccCurrency: Record<string, string> = {
      US: 'USD',
      BR: 'BRL',
      GB: 'GBP',
      CA: 'CAD',
      AU: 'AUD',
      DE: 'EUR',
      FR: 'EUR',
      JP: 'JPY',
    }
    return jsonResponse(
      {
        alerts: rows.map((r) => {
          const price = priceByKey.get(`${r.appid}:${r.country_code}`)
          return {
            ...r,
            email: r.subscribers?.email || '',
            maskedEmail: maskEmail(r.subscribers?.email || ''),
            currency: price?.currency || ccCurrency[r.country_code] || 'USD',
            last_checked_at: price?.checked_at || null,
            last_checked_cents: price?.final_cents ?? null,
          }
        }),
      },
      200,
      origin,
    )
  }

  if (path === '/v1/admin/whitelist' && request.method === 'GET') {
    const rows = (await sb(env, 'tracker_whitelist?select=email,created_at&order=email.asc')) as Array<{
      email: string
      created_at: string
    }>
    return jsonResponse({ emails: rows }, 200, origin)
  }

  if (path === '/v1/admin/whitelist' && request.method === 'POST') {
    const body = (await request.json()) as { email?: string }
    const email = String(body.email || '').trim().toLowerCase()
    if (!email.includes('@')) return jsonResponse({ error: 'Email required' }, 400, origin)
    await sb(env, 'tracker_whitelist', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates',
      body: JSON.stringify({ email }),
    })
    await audit(env, 'whitelist_add', email)
    return jsonResponse({ ok: true }, 200, origin)
  }

  if (path === '/v1/admin/whitelist' && request.method === 'DELETE') {
    const body = (await request.json()) as { email?: string }
    const email = String(body.email || '').trim().toLowerCase()
    await sb(env, `tracker_whitelist?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' })
    await audit(env, 'whitelist_remove', email)
    return jsonResponse({ ok: true }, 200, origin)
  }

  if (path.startsWith('/v1/admin/alerts/') && path.endsWith('/email') && request.method === 'GET') {
    const id = path.split('/')[4]
    const rows = (await sb(
      env,
      `alerts?id=eq.${id}&select=id,subscribers(email)`,
    )) as Array<{ id: string; subscribers: { email: string } }>
    await audit(env, 'unmask_email', id)
    return jsonResponse({ email: rows[0]?.subscribers?.email || null }, 200, origin)
  }

  if (path === '/v1/admin/top-games' && request.method === 'GET') {
    const rows = (await sb(env, 'alerts?select=appid,apps(name)&status=neq.deleted')) as Array<{
      appid: number
      apps: { name: string }
    }>
    const counts = new Map<number, { appid: number; name: string; n: number }>()
    for (const r of rows) {
      const cur = counts.get(r.appid) || { appid: r.appid, name: r.apps?.name || String(r.appid), n: 0 }
      cur.n += 1
      counts.set(r.appid, cur)
    }
    return jsonResponse({ games: [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 20) }, 200, origin)
  }

  if (path === '/v1/admin/sources' && request.method === 'GET') {
    const rows = (await sb(env, 'subscribers?select=source')) as Array<{ source: string | null }>
    const counts: Record<string, number> = {}
    for (const r of rows) {
      const k = r.source || 'unknown'
      counts[k] = (counts[k] || 0) + 1
    }
    return jsonResponse({ sources: counts }, 200, origin)
  }

  if (path === '/v1/admin/email' && request.method === 'GET') {
    const rows = (await sb(env, 'notifications?select=kind,sent_at')) as Array<{
      kind: string
      sent_at: string
    }>
    const day = new Date().toISOString().slice(0, 10)
    const month = day.slice(0, 7)
    const today = rows.filter((r) => r.sent_at.startsWith(day)).length
    const thisMonth = rows.filter((r) => r.sent_at.startsWith(month)).length
    return jsonResponse(
      { today, thisMonth, capDay: 100, capMonth: 3000, total: rows.length },
      200,
      origin,
    )
  }

  if (path.startsWith('/v1/admin/alerts/') && request.method === 'DELETE') {
    const id = path.split('/')[4]
    await sb(env, `alerts?id=eq.${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'deleted' }),
    })
    await audit(env, 'delete_alert', id)
    return jsonResponse({ ok: true }, 200, origin)
  }

  if (path === '/v1/admin/unsubscribe' && request.method === 'POST') {
    const body = (await request.json()) as { email?: string }
    const email = String(body.email || '').trim().toLowerCase()
    const subs = (await sb(
      env,
      `subscribers?email=eq.${encodeURIComponent(email)}&select=id`,
    )) as Array<{ id: string }>
    if (subs[0]) {
      await sb(env, `alerts?subscriber_id=eq.${subs[0].id}&status=in.(pending,active)`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'deleted' }),
      })
      await sb(env, `subscribers?id=eq.${subs[0].id}`, {
        method: 'PATCH',
        body: JSON.stringify({ unsubscribed_at: new Date().toISOString() }),
      })
    }
    await audit(env, 'force_unsubscribe', email)
    return jsonResponse({ ok: true }, 200, origin)
  }

  if (path === '/v1/admin/cron' && request.method === 'POST') {
    const result = await runCron(env)
    await audit(env, 'manual_cron')
    return jsonResponse(result, 200, origin)
  }

  return jsonResponse({ error: 'Not found' }, 404, origin)
}
