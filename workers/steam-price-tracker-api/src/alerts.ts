import type { Env } from './env'
import { appOrigin, siteOrigin } from './env'
import { jsonResponse } from './cors'
import { sb } from './supabase'
import { getPrice } from './steam/client'
import { describeCondition, sendConfirmEmail, sendManageLinkEmail } from './email'
import { effectivePlan, gameCapFor, wouldExceedGameCap } from './entitlements'
import { bindLicenseKey } from './stripe'
import {
  attachPriceHistory,
  fetchPriceHistoryForAppids,
  persistPriceHistory,
  seedPriceHistoryIfEmpty,
  upsertAppPrice,
} from './price-history'

const DISPOSABLE = new Set([
  'mailinator.com',
  '10minutemail.com',
  'guerrillamail.com',
  'tempmail.com',
  'yopmail.com',
  'trashmail.com',
  'throwaway.email',
])

const NEUTRAL_CREATE =
  'If that address can receive mail, we sent a confirmation. The alert is not active until you click the link.'
const NEUTRAL_MANAGE = 'If that address has alerts, we sent a link.'

function maskEmail(email: string) {
  const [user, domain] = email.split('@')
  if (!domain) return '••••'
  const u = user[0] + '••••'
  return `${u}@${domain}`
}

export { maskEmail }

function invalidEmail(email: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return true
  const domain = email.split('@')[1]?.toLowerCase()
  return DISPOSABLE.has(domain)
}

const TURNSTILE_HOSTS = new Set([
  'codedcitadel.com',
  'www.codedcitadel.com',
  'localhost',
  '127.0.0.1',
])

async function verifyTurnstile(env: Env, token: string | undefined, ip: string) {
  const secret = env.TURNSTILE_SECRET_STEAM_PRICE_TRACKER
  if (!secret) return true
  if (!token || token.length > 2048) return false
  const body = new URLSearchParams({ secret, response: token, remoteip: ip })
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body,
  })
  const data = (await res.json()) as { success?: boolean; hostname?: string }
  if (!data.success) return false
  if (data.hostname && !TURNSTILE_HOSTS.has(data.hostname)) return false
  return true
}

async function rateLimit(env: Env, ip: string) {
  const hour = Math.floor(Date.now() / 3_600_000)
  const key = `rl:alerts:${ip}:${hour}`
  const n = Number((await env.STEAM_PRICE_TRACKER_KV.get(key)) || '0')
  if (n >= 10) return false
  await env.STEAM_PRICE_TRACKER_KV.put(key, String(n + 1), { expirationTtl: 3700 })
  return true
}

type AlertRow = {
  id: string
  subscriber_id: string
  appid: number
  country_code: string
  kind: string
  threshold_cents: number | null
  threshold_percent: number | null
  status: string
  created_at: string
  triggered_at: string | null
}

type SubRow = {
  id: string
  email: string
  verified_at: string | null
  manage_token: string
  unsubscribed_at: string | null
  plan?: string | null
  plan_until?: string | null
}

async function getOrCreateSubscriber(env: Env, email: string, source: string): Promise<SubRow> {
  const existing = (await sb(
    env,
    `subscribers?email=eq.${encodeURIComponent(email)}&select=*`,
  )) as SubRow[]
  if (existing[0]) return existing[0]
  const created = (await sb(env, 'subscribers', {
    method: 'POST',
    prefer: 'return=representation',
    body: JSON.stringify({ email, source }),
  })) as SubRow[]
  return created[0]
}

async function isWhitelisted(env: Env, email: string) {
  try {
    const rows = (await sb(
      env,
      `tracker_whitelist?email=eq.${encodeURIComponent(email)}&select=email`,
    )) as Array<{ email: string }>
    return Boolean(rows[0])
  } catch {
    return false
  }
}

async function liveAlertsFor(
  env: Env,
  subscriberId: string,
): Promise<Array<AlertRow & { apps?: { name: string; header_image: string } }>> {
  return (await sb(
    env,
    `alerts?subscriber_id=eq.${subscriberId}&status=in.(pending,active)&select=*,apps(name,header_image)`,
  )) as Array<AlertRow & { apps?: { name: string; header_image: string } }>
}

async function upsertApp(
  env: Env,
  quote: { appid: number; name: string; header_image: string | null; type: string; is_free: boolean },
) {
  await sb(env, 'apps', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates',
    body: JSON.stringify({
      appid: quote.appid,
      name: quote.name,
      header_image: quote.header_image,
      type: quote.type,
      is_free: quote.is_free,
      last_seen_at: new Date().toISOString(),
    }),
  })
}

function alreadyAtTarget(
  quote: { final_cents: number | null; discount_percent: number },
  kind: string,
  thresholdCents?: number,
  thresholdPercent?: number,
) {
  if (kind === 'price' && quote.final_cents != null && thresholdCents != null) {
    return quote.final_cents <= thresholdCents
  }
  if (kind === 'discount' && thresholdPercent != null) {
    return quote.discount_percent >= thresholdPercent
  }
  return false
}

export async function handleCreateAlert(request: Request, env: Env, origin: string | null) {
  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0'
  if (!(await rateLimit(env, ip))) {
    return jsonResponse({ error: 'Too many requests. Try again later.' }, 429, origin)
  }
  const body = (await request.json()) as {
    email?: string
    appid?: number
    cc?: string
    kind?: string
    threshold?: number
    turnstileToken?: string
    replace?: boolean
    source?: string
    license_key?: string
  }
  const email = String(body.email || '').trim().toLowerCase()
  if (invalidEmail(email)) {
    return jsonResponse({ ok: true, message: NEUTRAL_CREATE }, 200, origin)
  }
  if (!(await verifyTurnstile(env, body.turnstileToken, ip))) {
    return jsonResponse({ error: 'Verification failed. Refresh and try again.' }, 400, origin)
  }
  const appid = Number(body.appid)
  const cc = String(body.cc || 'US').toUpperCase().slice(0, 2)
  const kind = body.kind === 'discount' ? 'discount' : 'price'
  const threshold = Number(body.threshold)
  if (!appid || !Number.isFinite(threshold)) {
    return jsonResponse({ error: 'Missing game or threshold.' }, 400, origin)
  }
  const quote = await getPrice(env, appid, cc)
  if (!quote) return jsonResponse({ error: 'Could not load that game’s price.' }, 400, origin)
  if (quote.type && quote.type !== 'game' && quote.type !== 'dlc') {
    /* allow game */
  }
  if (quote.type && !['game', 'dlc'].includes(quote.type) && quote.type !== 'app') {
    return jsonResponse({ error: 'Bundles are not supported yet. Track a single game instead.' }, 400, origin)
  }
  const thresholdCents = kind === 'price' ? Math.round(threshold) : null
  const thresholdPercent = kind === 'discount' ? Math.round(threshold) : null
  if (alreadyAtTarget(quote, kind, thresholdCents ?? undefined, thresholdPercent ?? undefined)) {
    return jsonResponse(
      {
        alreadyAtTarget: true,
        price: quote,
        message: `Good news — it’s already ${quote.discount_percent}% off / ${quote.final_cents} ${quote.currency}.`,
        storeUrl: quote.store_url,
      },
      200,
      origin,
    )
  }
  await upsertApp(env, quote)
  try {
    const existingPrice = (await sb(
      env,
      `app_prices?appid=eq.${appid}&country_code=eq.${encodeURIComponent(cc)}&select=final_cents,discount_percent,checked_at`,
    )) as Array<{ final_cents: number | null; discount_percent: number; checked_at?: string }>
    await upsertAppPrice(env, quote, cc)
    await persistPriceHistory(env, existingPrice[0] || null, quote, cc)
    await seedPriceHistoryIfEmpty(env, quote, cc)
  } catch (err) {
    console.log('[spt] app_prices seed', err)
  }
  const licenseKey = String(body.license_key || '').trim()
  if (licenseKey) {
    await bindLicenseKey(env, { licenseKey, email })
  }
  const sub = await getOrCreateSubscriber(env, email, body.source || 'website')
  if (sub.unsubscribed_at) {
    return jsonResponse({ ok: true, message: NEUTRAL_CREATE }, 200, origin)
  }
  const live = await liveAlertsFor(env, sub.id)
  const unlimited = await isWhitelisted(env, email)
  const plan = effectivePlan(sub)
  const cap = gameCapFor(plan, unlimited)
  if (wouldExceedGameCap(live, appid, cap)) {
    return jsonResponse(
      {
        occupied: true,
        cap,
        plan,
        current: live[0],
        message:
          plan === 'basic'
            ? `Basic watches ${cap} game. Delete one from My alerts or upgrade to watch more.`
            : `You’re watching ${cap} games already. Delete one from My alerts or upgrade.`,
      },
      200,
      origin,
    )
  }
  const rows = (await sb(env, 'alerts', {
    method: 'POST',
    prefer: 'return=representation',
    body: JSON.stringify({
      subscriber_id: sub.id,
      appid,
      country_code: cc,
      kind,
      threshold_cents: thresholdCents,
      threshold_percent: thresholdPercent,
      status: sub.verified_at ? 'active' : 'pending',
    }),
  })) as AlertRow[]
  const created = rows[0]
  if (!sub.verified_at) {
    const tokenRows = (await sb(env, 'verifications', {
      method: 'POST',
      prefer: 'return=representation',
      body: JSON.stringify({ alert_id: created.id }),
    })) as Array<{ token: string }>
    const token = tokenRows[0]?.token
    const apiOrigin = (env.API_ORIGIN_STEAM_PRICE_TRACKER || new URL(request.url).origin).replace(/\/$/, '')
    const front = appOrigin(origin, env)
    const confirmUrl = `${apiOrigin}/v1/confirm?token=${token}&site=${encodeURIComponent(front)}`
    await sendConfirmEmail(env, email, confirmUrl, quote.name)
  }
  return jsonResponse(
    {
      ok: true,
      message: sub.verified_at
        ? 'You’re watching this game now. We’ll email you when it hits the target.'
        : NEUTRAL_CREATE,
      immediate: Boolean(sub.verified_at),
      condition: describeCondition({
        kind,
        threshold_cents: thresholdCents,
        threshold_percent: thresholdPercent,
        name: quote.name,
        currency: quote.currency,
        initial_cents: quote.initial_cents,
      }),
      email,
    },
    200,
    origin,
  )
}

export async function handleManageLink(request: Request, env: Env, origin: string | null) {
  const body = (await request.json()) as { email?: string }
  const email = String(body.email || '').trim().toLowerCase()
  if (!invalidEmail(email)) {
    const rows = (await sb(
      env,
      `subscribers?email=eq.${encodeURIComponent(email)}&select=*`,
    )) as SubRow[]
    const sub = rows[0]
    if (sub && !sub.unsubscribed_at) {
      const manageUrl = `${appOrigin(origin, env)}/tools/steam-price-tracker/alerts?token=${sub.manage_token}`
      await sendManageLinkEmail(env, email, manageUrl)
    }
  }
  return jsonResponse({ ok: true, message: NEUTRAL_MANAGE }, 200, origin)
}

const MANAGE_TOKEN_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function handleListAlerts(url: URL, env: Env, origin: string | null) {
  try {
    return await listAlertsInner(url, env, origin)
  } catch (err) {
    console.log('[spt] list-alerts', err)
    return jsonResponse({ error: 'Could not load alerts.' }, 500, origin)
  }
}

async function listAlertsInner(url: URL, env: Env, origin: string | null) {
  const token = url.searchParams.get('token') || ''
  if (!token) return jsonResponse({ error: 'Missing token' }, 400, origin)
  if (!MANAGE_TOKEN_RE.test(token)) return jsonResponse({ error: 'Invalid link' }, 404, origin)
  const subs = (await sb(
    env,
    `subscribers?manage_token=eq.${encodeURIComponent(token)}&select=*`,
  )) as SubRow[]
  const sub = subs[0]
  if (!sub) return jsonResponse({ error: 'Invalid link' }, 404, origin)
  const alerts = (await sb(
    env,
    `alerts?subscriber_id=eq.${sub.id}&status=neq.deleted&select=*,apps(name,header_image)&order=created_at.desc`,
  )) as Array<{
    appid: number
    country_code: string
    app_prices?: {
      currency: string
      final_cents: number | null
      initial_cents: number | null
      discount_percent: number
    } | null
  }>
  const appids = [...new Set(alerts.map((a) => a.appid))]
  if (appids.length) {
    const prices = (await sb(
      env,
      `app_prices?appid=in.(${appids.join(',')})&select=appid,country_code,currency,final_cents,initial_cents,discount_percent`,
    )) as Array<{
      appid: number
      country_code: string
      currency: string
      final_cents: number | null
      initial_cents: number | null
      discount_percent: number
    }>
    const byKey = new Map(
      prices.map((p) => [`${p.appid}:${String(p.country_code || '').toUpperCase()}`, p]),
    )
    for (const alert of alerts) {
      const cc = String(alert.country_code || '').toUpperCase()
      alert.app_prices = byKey.get(`${alert.appid}:${cc}`) || null
    }
    try {
      const historyRows = await fetchPriceHistoryForAppids(env, appids)
      const withHistory = attachPriceHistory(alerts, historyRows)
      return jsonResponse({ email: sub.email, alerts: withHistory }, 200, origin)
    } catch (err) {
      console.log('[spt] price_history list', err)
    }
  }
  return jsonResponse({ email: sub.email, alerts }, 200, origin)
}

export async function handleDeleteAlert(id: string, url: URL, env: Env, origin: string | null) {
  const token = url.searchParams.get('token') || ''
  const ok = await mutateOwnedAlert(env, id, token, { status: 'deleted' })
  if (!ok) return jsonResponse({ error: 'Not found' }, 404, origin)
  return jsonResponse({ ok: true }, 200, origin)
}

export async function handleUpdateAlert(
  id: string,
  request: Request,
  url: URL,
  env: Env,
  origin: string | null,
) {
  const token = url.searchParams.get('token') || ''
  const body = (await request.json()) as { threshold?: number; kind?: string }
  const threshold = Number(body.threshold)
  if (!Number.isFinite(threshold) || threshold <= 0) {
    return jsonResponse({ error: 'Enter a target.' }, 400, origin)
  }
  const subs = (await sb(
    env,
    `subscribers?manage_token=eq.${encodeURIComponent(token)}&select=id`,
  )) as Array<{ id: string }>
  if (!subs[0]) return jsonResponse({ error: 'Invalid link' }, 404, origin)
  const existing = (await sb(
    env,
    `alerts?id=eq.${id}&subscriber_id=eq.${subs[0].id}&select=*`,
  )) as AlertRow[]
  const row = existing[0]
  if (!row) return jsonResponse({ error: 'Not found' }, 404, origin)
  const nextKind = body.kind === 'discount' || body.kind === 'price' ? body.kind : row.kind
  const patch: Record<string, unknown> =
    nextKind === 'price'
      ? { kind: 'price', threshold_cents: Math.round(threshold), threshold_percent: null }
      : { kind: 'discount', threshold_percent: Math.round(threshold), threshold_cents: null }
  await sb(env, `alerts?id=eq.${id}&subscriber_id=eq.${subs[0].id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
  return jsonResponse({ ok: true }, 200, origin)
}

export async function handleRearm(id: string, url: URL, env: Env, origin: string | null) {
  const token = url.searchParams.get('token') || ''
  const subs = (await sb(
    env,
    `subscribers?manage_token=eq.${encodeURIComponent(token)}&select=*`,
  )) as SubRow[]
  const sub = subs[0]
  if (!sub) return jsonResponse({ error: 'Invalid link' }, 404, origin)
  const live = await liveAlertsFor(env, sub.id)
  const unlimited = await isWhitelisted(env, sub.email)
  const plan = effectivePlan(sub)
  const cap = gameCapFor(plan, unlimited)
  const existing = live.find((a) => a.id === id)
  const appid = existing?.appid ?? 0
  if (wouldExceedGameCap(live.filter((a) => a.id !== id), appid, cap)) {
    return jsonResponse(
      {
        occupied: true,
        cap,
        plan,
        message: `You’re watching ${cap} games already. Delete one first or upgrade.`,
      },
      200,
      origin,
    )
  }
  const ok = await mutateOwnedAlert(env, id, token, { status: 'active', triggered_at: null })
  if (!ok) return jsonResponse({ error: 'Not found' }, 404, origin)
  return jsonResponse({ ok: true }, 200, origin)
}

async function mutateOwnedAlert(env: Env, id: string, token: string, patch: Record<string, unknown>) {
  const subs = (await sb(
    env,
    `subscribers?manage_token=eq.${encodeURIComponent(token)}&select=id`,
  )) as Array<{ id: string }>
  if (!subs[0]) return false
  await sb(env, `alerts?id=eq.${id}&subscriber_id=eq.${subs[0].id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
  return true
}

export async function handleConfirm(url: URL, env: Env) {
  const token = url.searchParams.get('token') || ''
  const origin = appOrigin(url.searchParams.get('site'), env)
  const rows = (await sb(
    env,
    `verifications?token=eq.${encodeURIComponent(token)}&select=*`,
  )) as Array<{ token: string; alert_id: string; expires_at: string; used_at: string | null }>
  const row = rows[0]
  const fail = `${origin}/tools/steam-price-tracker/confirmed?ok=0`
  if (!row || row.used_at || Date.parse(row.expires_at) < Date.now()) {
    return Response.redirect(fail, 302)
  }
  const alerts = (await sb(
    env,
    `alerts?id=eq.${row.alert_id}&select=*`,
  )) as AlertRow[]
  const alert = alerts[0]
  if (!alert) return Response.redirect(fail, 302)
  await sb(env, `alerts?id=eq.${alert.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'active' }),
  })
  await sb(env, `subscribers?id=eq.${alert.subscriber_id}`, {
    method: 'PATCH',
    body: JSON.stringify({ verified_at: new Date().toISOString() }),
  })
  await sb(env, `verifications?token=eq.${token}`, {
    method: 'PATCH',
    body: JSON.stringify({ used_at: new Date().toISOString() }),
  })
  return Response.redirect(`${origin}/tools/steam-price-tracker/confirmed?ok=1&appid=${alert.appid}`, 302)
}

export async function handleUnsubscribe(url: URL, env: Env) {
  const token = url.searchParams.get('token') || ''
  const origin = appOrigin(url.searchParams.get('site'), env)
  const subs = (await sb(
    env,
    `subscribers?manage_token=eq.${encodeURIComponent(token)}&select=*`,
  )) as SubRow[]
  const sub = subs[0]
  if (sub) {
    await sb(env, `alerts?subscriber_id=eq.${sub.id}&status=in.(pending,active)`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'deleted' }),
    })
    await sb(env, `subscribers?id=eq.${sub.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ unsubscribed_at: new Date().toISOString() }),
    })
  }
  return Response.redirect(`${origin}/tools/steam-price-tracker/alerts?unsubscribed=1`, 302)
}

export async function handleResend(request: Request, env: Env, origin: string | null) {
  const body = (await request.json()) as { email?: string; appid?: number }
  return jsonResponse({ ok: true, message: NEUTRAL_CREATE }, 200, origin)
}
