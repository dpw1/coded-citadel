import type { Env } from '../env'
import { isTierHealthy, recordTierResult } from './circuit'
import { parseSteamAppId } from './urls'

export type PriceQuote = {
  appid: number
  name: string
  header_image: string | null
  type: string
  is_free: boolean
  country_code: string
  currency: string
  initial_cents: number | null
  final_cents: number | null
  discount_percent: number
  store_url: string
}

const HEALTH_APPID = 440

function ua(env: Env) {
  return env.USER_AGENT_STEAM_PRICE_TRACKER || 'CodedCitadel-SteamPriceTracker/1.0'
}

async function steamFetch(env: Env, url: string) {
  return fetch(url, {
    headers: {
      'User-Agent': ua(env),
      Accept: 'application/json',
    },
  })
}

function headerImage(appid: number) {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`
}

function storeUrl(appid: number) {
  return `https://store.steampowered.com/app/${appid}/`
}

export async function searchStore(env: Env, q: string, cc: string): Promise<PriceQuote[]> {
  const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&cc=${encodeURIComponent(cc)}&l=en`
  const res = await steamFetch(env, url)
  if (!res.ok) throw new Error(`storesearch ${res.status}`)
  const data = (await res.json()) as {
    items?: Array<{
      id: number
      name: string
      tiny_image?: string
      type?: string
      price?: { currency?: string; initial?: number; final?: number }
    }>
  }
  return (data.items || []).slice(0, 8).map((item) => {
    const initial = item.price?.initial ?? null
    const final = item.price?.final ?? null
    const discount =
      initial && final && initial > 0 ? Math.round(((initial - final) / initial) * 100) : 0
    return {
      appid: item.id,
      name: item.name,
      header_image: item.tiny_image || headerImage(item.id),
      type: item.type || 'game',
      is_free: !item.price,
      country_code: cc,
      currency: item.price?.currency || 'USD',
      initial_cents: initial,
      final_cents: final,
      discount_percent: discount,
      store_url: storeUrl(item.id),
    }
  })
}

async function getItemsBatch(
  env: Env,
  appids: number[],
  cc: string,
): Promise<Map<number, PriceQuote>> {
  const input = {
    ids: appids.map((appid) => ({ appid })),
    context: { language: 'english', country_code: cc },
    data_request: { include_assets: true, include_release: true },
  }
  const url = `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`
  const res = await steamFetch(env, url)
  if (res.status === 429 || res.status >= 500) {
    await recordTierResult(env, 'getitems', false)
    throw new Error(`getitems ${res.status}`)
  }
  if (!res.ok) {
    await recordTierResult(env, 'getitems', false)
    throw new Error(`getitems ${res.status}`)
  }
  const data = (await res.json()) as {
    response?: {
      store_items?: Array<{
        id?: number
        appid?: number
        name?: string
        type?: number
        is_free?: boolean
        success?: number
        assets?: { header?: string; asset_url_format?: string }
        best_purchase_option?: {
          formatted_final_price?: string
          formatted_original_price?: string
          discount_pct?: number
          user_can_purchase_as_gift?: boolean
        }
        purchase_options?: Array<{
          formatted_final_price?: string
          formatted_original_price?: string
          discount_pct?: number
        }>
      }>
    }
  }
  await recordTierResult(env, 'getitems', true)
  const map = new Map<number, PriceQuote>()
  for (const item of data.response?.store_items || []) {
    const appid = Number(item.appid || item.id)
    if (!appid) continue
    const opt = item.best_purchase_option || item.purchase_options?.[0]
    const final = parsePriceToCents(opt?.formatted_final_price)
    const initial = parsePriceToCents(opt?.formatted_original_price) ?? final
    map.set(appid, {
      appid,
      name: item.name || `App ${appid}`,
      header_image: headerImage(appid),
      type: 'game',
      is_free: Boolean(item.is_free) || final === 0,
      country_code: cc,
      currency: guessCurrency(cc),
      initial_cents: initial,
      final_cents: final,
      discount_percent: Number(opt?.discount_pct) || 0,
      store_url: storeUrl(appid),
    })
  }
  return map
}

function parsePriceToCents(formatted?: string | null): number | null {
  if (!formatted) return null
  const digits = formatted.replace(/[^\d.,]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')
  const n = Number.parseFloat(digits)
  if (!Number.isFinite(n)) return null
  return Math.round(n * 100)
}

function guessCurrency(cc: string) {
  const map: Record<string, string> = {
    US: 'USD',
    BR: 'BRL',
    GB: 'GBP',
    CA: 'CAD',
    AU: 'AUD',
    EU: 'EUR',
    DE: 'EUR',
    FR: 'EUR',
    JP: 'JPY',
    AR: 'USD',
    TR: 'USD',
  }
  return map[cc.toUpperCase()] || 'USD'
}

async function appDetails(env: Env, appid: number, cc: string): Promise<PriceQuote | null> {
  const url = `https://store.steampowered.com/api/appdetails?appids=${appid}&cc=${encodeURIComponent(cc)}&l=en`
  const res = await steamFetch(env, url)
  if (res.status === 429 || res.status >= 500) {
    await recordTierResult(env, 'appdetails', false)
    return null
  }
  if (!res.ok) {
    await recordTierResult(env, 'appdetails', false)
    return null
  }
  const data = (await res.json()) as Record<
    string,
    {
      success?: boolean
      data?: {
        name?: string
        type?: string
        is_free?: boolean
        header_image?: string
        price_overview?: {
          currency: string
          initial: number
          final: number
          discount_percent: number
        }
      }
    }
  >
  const entry = data[String(appid)]
  if (!entry?.success || !entry.data) {
    await recordTierResult(env, 'appdetails', false)
    return null
  }
  await recordTierResult(env, 'appdetails', true)
  const p = entry.data.price_overview
  return {
    appid,
    name: entry.data.name || `App ${appid}`,
    header_image: entry.data.header_image || headerImage(appid),
    type: entry.data.type || 'game',
    is_free: Boolean(entry.data.is_free),
    country_code: cc,
    currency: p?.currency || guessCurrency(cc),
    initial_cents: p?.initial ?? (entry.data.is_free ? 0 : null),
    final_cents: p?.final ?? (entry.data.is_free ? 0 : null),
    discount_percent: p?.discount_percent ?? 0,
    store_url: storeUrl(appid),
  }
}

async function itadPrice(env: Env, appid: number, cc: string): Promise<PriceQuote | null> {
  const key = env.ITAD_API_KEY_STEAM_PRICE_TRACKER
  if (!key) return null
  const url = `https://api.isthereanydeal.com/games/lookup/v1?key=${encodeURIComponent(key)}&appid=${appid}`
  const res = await steamFetch(env, url)
  if (!res.ok) {
    await recordTierResult(env, 'itad', false)
    return null
  }
  const data = (await res.json()) as { found?: boolean; game?: { title?: string; id?: string } }
  await recordTierResult(env, 'itad', Boolean(data.found))
  if (!data.found || !data.game) return null
  return {
    appid,
    name: data.game.title || `App ${appid}`,
    header_image: headerImage(appid),
    type: 'game',
    is_free: false,
    country_code: cc,
    currency: guessCurrency(cc),
    initial_cents: null,
    final_cents: null,
    discount_percent: 0,
    store_url: storeUrl(appid),
  }
}

export async function getPrice(env: Env, appid: number, cc: string): Promise<PriceQuote | null> {
  if (await isTierHealthy(env, 'getitems')) {
    try {
      const batch = await getItemsBatch(env, [appid], cc)
      const hit = batch.get(appid)
      if (hit && (hit.final_cents != null || hit.is_free)) return hit
    } catch {
      /* fall through */
    }
  }
  if (await isTierHealthy(env, 'appdetails')) {
    const details = await appDetails(env, appid, cc)
    if (details) return details
  }
  if (await isTierHealthy(env, 'itad')) {
    return itadPrice(env, appid, cc)
  }
  return null
}

export async function getPricesBatch(env: Env, appids: number[], cc: string) {
  const unique = [...new Set(appids)]
  const result = new Map<number, PriceQuote>()
  const chunks: number[][] = []
  for (let i = 0; i < unique.length; i += 50) chunks.push(unique.slice(i, i + 50))
  for (const chunk of chunks) {
    let got = new Map<number, PriceQuote>()
    if (await isTierHealthy(env, 'getitems')) {
      try {
        got = await getItemsBatch(env, chunk, cc)
      } catch {
        got = new Map()
      }
    }
    for (const id of chunk) {
      const hit = got.get(id)
      if (hit && hit.final_cents != null) {
        result.set(id, hit)
        continue
      }
      const fallback = await getPrice(env, id, cc)
      if (fallback) result.set(id, fallback)
    }
  }
  return result
}

export async function resolveQuery(env: Env, q: string, cc: string) {
  const appid = parseSteamAppId(q)
  if (appid) {
    const price = await getPrice(env, appid, cc)
    return price ? [price] : []
  }
  return searchStore(env, q, cc)
}

const STEAM_ITAD_SHOP = 61
const TWO_YEARS_MS = 730 * 24 * 60 * 60 * 1000

export type SteamLow = {
  cents: number
  currency: string
  at: string | null
}

export async function getSteamTwoYearLow(
  env: Env,
  appid: number,
  cc: string,
): Promise<SteamLow | null> {
  const key = env.ITAD_API_KEY_STEAM_PRICE_TRACKER
  if (!key) return null
  const lookupUrl = `https://api.isthereanydeal.com/games/lookup/v1?key=${encodeURIComponent(key)}&appid=${appid}`
  const lookupRes = await steamFetch(env, lookupUrl)
  if (!lookupRes.ok) return null
  const lookup = (await lookupRes.json()) as { found?: boolean; game?: { id?: string } }
  const gameId = lookup.game?.id
  if (!lookup.found || !gameId) return null
  const since = new Date(Date.now() - TWO_YEARS_MS).toISOString()
  const histUrl = `https://api.isthereanydeal.com/games/history/v2?key=${encodeURIComponent(key)}&id=${encodeURIComponent(gameId)}&country=${encodeURIComponent(cc)}&shops=${STEAM_ITAD_SHOP}&since=${encodeURIComponent(since)}`
  const histRes = await steamFetch(env, histUrl)
  if (!histRes.ok) return null
  const rows = (await histRes.json()) as Array<{
    timestamp?: string
    shop?: { name?: string }
    deal?: { price?: { amountInt?: number; currency?: string } } | null
  }>
  let best: SteamLow | null = null
  for (const row of rows || []) {
    const cents = row.deal?.price?.amountInt
    if (cents == null) continue
    if (!best || cents < best.cents) {
      best = {
        cents,
        currency: row.deal?.price?.currency || guessCurrency(cc),
        at: row.timestamp || null,
      }
    }
  }
  return best
}

export async function pingHealthApp(env: Env) {
  const quote = await getPrice(env, HEALTH_APPID, 'US')
  await env.STEAM_PRICE_TRACKER_KV.put(
    'health:last',
    JSON.stringify({ at: Date.now(), ok: Boolean(quote), appid: HEALTH_APPID }),
  )
  return quote
}

const cache = caches.default

export async function cachedJson<T>(request: Request, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
  const hit = await cache.match(request)
  if (hit) return (await hit.json()) as T
  const data = await loader()
  const res = new Response(JSON.stringify(data), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${ttlSeconds}`,
    },
  })
  await cache.put(request, res.clone())
  return data
}
