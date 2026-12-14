import type { Env } from '../env'
import type { PriceQuote } from './client'
import { parseWishlistInput } from './urls'

const PAGE_SIZE = 100
const MAX_ITEMS = 400

type SteamWishlistItem = {
  appid?: number
  priority?: number
  date_added?: number
  store_item?: {
    name?: string
    appid?: number
    id?: number
    is_free?: boolean
    best_purchase_option?: {
      final_price_in_cents?: string | number
      original_price_in_cents?: string | number
      formatted_final_price?: string
      formatted_original_price?: string
      discount_pct?: number
    }
  }
}

function ua(env: Env) {
  return env.USER_AGENT_STEAM_PRICE_TRACKER || 'CodedCitadel-SteamPriceTracker/1.0'
}

function headerImage(appid: number) {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`
}

function storeUrl(appid: number) {
  return `https://store.steampowered.com/app/${appid}/`
}

function guessCurrency(cc: string) {
  const map: Record<string, string> = {
    US: 'USD',
    BR: 'BRL',
    GB: 'GBP',
    CA: 'CAD',
    AU: 'AUD',
    DE: 'EUR',
    FR: 'EUR',
    JP: 'JPY',
  }
  return map[cc.toUpperCase()] || 'USD'
}

function centsFrom(value: string | number | undefined, formatted?: string) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value)
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value)
  if (!formatted) return null
  const digits = formatted.replace(/[^\d.,]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')
  const n = Number.parseFloat(digits)
  if (!Number.isFinite(n)) return null
  return Math.round(n * 100)
}

function quoteFromItem(item: SteamWishlistItem, cc: string): PriceQuote | null {
  const store = item.store_item
  const appid = Number(item.appid || store?.appid || store?.id)
  if (!appid) return null
  const opt = store?.best_purchase_option
  const final = centsFrom(opt?.final_price_in_cents, opt?.formatted_final_price)
  const initial = centsFrom(opt?.original_price_in_cents, opt?.formatted_original_price) ?? final
  const isFree = Boolean(store?.is_free) || final === 0
  return {
    appid,
    name: store?.name || `App ${appid}`,
    header_image: headerImage(appid),
    type: 'game',
    is_free: isFree,
    country_code: cc,
    currency: guessCurrency(cc),
    initial_cents: initial,
    final_cents: final,
    discount_percent: Number(opt?.discount_pct) || 0,
    store_url: storeUrl(appid),
  }
}

async function steamJson(env: Env, url: string) {
  const res = await fetch(url, {
    headers: { 'User-Agent': ua(env), Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`steam ${res.status}`)
  return res.json() as Promise<unknown>
}

async function getWishlistItems(env: Env, steamid: string): Promise<SteamWishlistItem[]> {
  const data = (await steamJson(
    env,
    `https://api.steampowered.com/IWishlistService/GetWishlist/v1/?steamid=${encodeURIComponent(steamid)}`,
  )) as { response?: { items?: SteamWishlistItem[] } }
  return data.response?.items || []
}

async function getSortedPage(
  env: Env,
  steamid: string,
  shareToken: string,
  cc: string,
  startIndex: number,
): Promise<SteamWishlistItem[]> {
  const payload = {
    steamid,
    share_token: shareToken,
    start_index: startIndex,
    page_size: PAGE_SIZE,
    context: { language: 'english', country_code: cc },
    filters: {},
    data_request: { include_basic_info: true },
  }
  const url = `https://api.steampowered.com/IWishlistService/GetWishlistSortedFiltered/v1/?input_json=${encodeURIComponent(JSON.stringify(payload))}`
  const data = (await steamJson(env, url)) as { response?: { items?: SteamWishlistItem[] } }
  return data.response?.items || []
}

async function hydrateNames(env: Env, items: PriceQuote[], cc: string) {
  const missing = items.filter((i) => !i.name || i.name.startsWith('App ')).map((i) => i.appid)
  if (!missing.length) return items
  const chunks: number[][] = []
  for (let i = 0; i < missing.length; i += 50) chunks.push(missing.slice(i, i + 50))
  const byId = new Map<number, PriceQuote>()
  for (const chunk of chunks) {
    const input = {
      ids: chunk.map((appid) => ({ appid })),
      context: { language: 'english', country_code: cc },
      data_request: { include_assets: true },
    }
    const url = `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`
    try {
      const data = (await steamJson(env, url)) as {
        response?: {
          store_items?: Array<{
            id?: number
            appid?: number
            name?: string
            is_free?: boolean
            best_purchase_option?: NonNullable<SteamWishlistItem['store_item']>['best_purchase_option']
          }>
        }
      }
      for (const store of data.response?.store_items || []) {
        const appid = Number(store.appid || store.id)
        if (!appid) continue
        const mapped = quoteFromItem(
          { appid, store_item: { ...store, appid, best_purchase_option: store.best_purchase_option } },
          cc,
        )
        if (mapped) byId.set(appid, mapped)
      }
    } catch {
      /* keep placeholders */
    }
  }
  return items.map((item) => byId.get(item.appid) || item)
}

export async function fetchWishlist(env: Env, raw: string, cc: string): Promise<PriceQuote[]> {
  const ref = parseWishlistInput(raw)
  if (!ref) throw new Error('Paste a Steam wishlist URL or a 17-digit Steam ID.')

  let rawItems: SteamWishlistItem[] = []
  if (ref.shareToken) {
    for (let start = 0; start < MAX_ITEMS; start += PAGE_SIZE) {
      const page = await getSortedPage(env, ref.steamid, ref.shareToken, cc, start)
      rawItems = rawItems.concat(page)
      if (page.length < PAGE_SIZE) break
    }
  }
  if (!rawItems.length) {
    rawItems = await getWishlistItems(env, ref.steamid)
  }
  if (!rawItems.length) {
    throw new Error(
      'No games found. If the wishlist is private, paste a share link (it includes ?st=…).',
    )
  }

  let items = rawItems
    .slice(0, MAX_ITEMS)
    .map((row) => quoteFromItem(row, cc))
    .filter((row): row is PriceQuote => Boolean(row))
  items = await hydrateNames(env, items, cc)
  return items
}
