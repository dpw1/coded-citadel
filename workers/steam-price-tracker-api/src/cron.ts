import type { Env } from './env'
import { siteOrigin } from './env'
import { sb } from './supabase'
import { getPricesBatch, pingHealthApp } from './steam/client'
import { describeCondition, formatMoney, sendTriggeredEmail } from './email'

type Pair = { appid: number; country_code: string; checked_at?: string }

export async function runCron(env: Env) {
  const started = Date.now()
  let appsPolled = 0
  let alertsMatched = 0
  let emailsSent = 0
  let failures = 0
  try {
    await pingHealthApp(env)
  } catch {
    failures += 1
  }

  const active = (await sb(
    env,
    'alerts?status=eq.active&select=appid,country_code',
  )) as Array<{ appid: number; country_code: string }>
  const pairKey = new Map<string, Pair>()
  for (const row of active) {
    pairKey.set(`${row.appid}:${row.country_code}`, {
      appid: row.appid,
      country_code: row.country_code,
    })
  }
  const prices = (await sb(
    env,
    'app_prices?select=appid,country_code,checked_at,final_cents,discount_percent',
  )) as Array<Pair & { final_cents?: number; discount_percent?: number }>
  const checked = new Map(prices.map((p) => [`${p.appid}:${p.country_code}`, p.checked_at || '']))
  const pairs = [...pairKey.values()].sort((a, b) => {
    const ca = checked.get(`${a.appid}:${a.country_code}`) || ''
    const cb = checked.get(`${b.appid}:${b.country_code}`) || ''
    return ca.localeCompare(cb)
  })
  const slice = pairs.slice(0, 150)
  const byCountry = new Map<string, number[]>()
  for (const p of slice) {
    const list = byCountry.get(p.country_code) || []
    list.push(p.appid)
    byCountry.set(p.country_code, list)
  }

  for (const [cc, ids] of byCountry) {
    try {
      const quotes = await getPricesBatch(env, ids, cc)
      appsPolled += quotes.size
      for (const [appid, quote] of quotes) {
        const prev = prices.find((p) => p.appid === appid && p.country_code === cc)
        await sb(env, 'app_prices', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: JSON.stringify({
            appid,
            country_code: cc,
            currency: quote.currency,
            initial_cents: quote.initial_cents,
            final_cents: quote.final_cents,
            discount_percent: quote.discount_percent,
            checked_at: new Date().toISOString(),
          }),
        })
        if (
          prev &&
          (prev.final_cents !== quote.final_cents || prev.discount_percent !== quote.discount_percent)
        ) {
          await sb(env, 'price_history', {
            method: 'POST',
            body: JSON.stringify({
              appid,
              country_code: cc,
              final_cents: quote.final_cents,
              discount_percent: quote.discount_percent,
            }),
          })
        }
      }
    } catch (err) {
      failures += 1
      console.log('[spt] poll failed', cc, err)
    }
  }

  const matches = (await sb(
    env,
    'alerts?status=eq.active&select=*,subscribers(email,manage_token,unsubscribed_at),apps(name,header_image)',
  )) as Array<{
    id: string
    appid: number
    country_code: string
    kind: string
    threshold_cents: number | null
    threshold_percent: number | null
    subscribers: { email: string; manage_token: string; unsubscribed_at: string | null }
    apps: { name: string; header_image: string | null }
  }>

  const priceRows = (await sb(
    env,
    'app_prices?select=appid,country_code,final_cents,discount_percent,currency,initial_cents',
  )) as Array<{
    appid: number
    country_code: string
    final_cents: number | null
    discount_percent: number
    currency: string
    initial_cents: number | null
  }>
  const priceMap = new Map(priceRows.map((p) => [`${p.appid}:${p.country_code}`, p]))

  for (const alert of matches) {
    const price = priceMap.get(`${alert.appid}:${alert.country_code}`)
    if (!price || alert.subscribers?.unsubscribed_at) continue
    const hit =
      (alert.kind === 'price' &&
        price.final_cents != null &&
        alert.threshold_cents != null &&
        price.final_cents <= alert.threshold_cents) ||
      (alert.kind === 'discount' &&
        alert.threshold_percent != null &&
        price.discount_percent >= alert.threshold_percent)
    if (!hit) continue
    alertsMatched += 1
    const existing = (await sb(
      env,
      `notifications?alert_id=eq.${alert.id}&kind=eq.triggered&select=id`,
    )) as Array<{ id: string }>
    if (existing[0]) continue
    const origin = siteOrigin(env)
    const manageUrl = `${origin}/tools/steam-price-tracker/alerts?token=${alert.subscribers.manage_token}`
    const apiOrigin = (env.API_ORIGIN_STEAM_PRICE_TRACKER || origin).replace(/\/$/, '')
    const unsubscribeUrl = `${apiOrigin}/v1/unsubscribe?token=${alert.subscribers.manage_token}`
    try {
      const sent = await sendTriggeredEmail(env, {
        to: alert.subscribers.email,
        gameName: alert.apps?.name || `App ${alert.appid}`,
        condition: describeCondition({
          kind: alert.kind,
          threshold_cents: alert.threshold_cents,
          threshold_percent: alert.threshold_percent,
          name: alert.apps?.name,
          currency: price.currency,
          initial_cents: price.initial_cents,
        }),
        priceLabel: formatMoney(price.final_cents, price.currency),
        storeUrl: `https://store.steampowered.com/app/${alert.appid}/`,
        rearmUrl: `${manageUrl}&rearm=${alert.id}`,
        deleteUrl: `${manageUrl}&delete=${alert.id}`,
        manageUrl,
        unsubscribeUrl,
      })
      await sb(env, 'notifications', {
        method: 'POST',
        body: JSON.stringify({
          alert_id: alert.id,
          kind: 'triggered',
          provider_id: sent.id,
          price_cents: price.final_cents,
        }),
      })
      await sb(env, `alerts?id=eq.${alert.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'triggered', triggered_at: new Date().toISOString() }),
      })
      emailsSent += 1
    } catch (err) {
      failures += 1
      console.log('[spt] email failed', alert.id, err)
    }
  }

  await sb(env, 'cron_runs', {
    method: 'POST',
    body: JSON.stringify({
      started_at: new Date(started).toISOString(),
      finished_at: new Date().toISOString(),
      apps_polled: appsPolled,
      alerts_matched: alertsMatched,
      emails_sent: emailsSent,
      failures,
    }),
  })
  return { appsPolled, alertsMatched, emailsSent, failures, ms: Date.now() - started }
}
