const PAGE_SIZE = 100
const MAX_ITEMS = 400

export function parseWishlistInput(input) {
  const raw = String(input || '').trim()
  if (!raw) return null
  let steamid = ''
  let shareToken = ''
  const href = raw.includes('://') ? raw : raw.includes('/') ? `https://${raw}` : ''
  if (href) {
    try {
      const u = new URL(href)
      shareToken = u.searchParams.get('st') || u.searchParams.get('share_token') || ''
      const profile = u.pathname.match(/profiles\/(\d{17})/i)
      if (profile) steamid = profile[1]
    } catch {
      /* ignore */
    }
  }
  if (!steamid) {
    const id = raw.match(/7656119\d{10}/)
    if (id) steamid = id[0]
  }
  if (!shareToken) {
    const st = raw.match(/[?&]st=(\d+)/i)
    if (st) shareToken = st[1]
  }
  if (!steamid && /^\d{17}$/.test(raw)) steamid = raw
  if (!steamid) return null
  return { steamid, shareToken: shareToken || null }
}

function headerImage(appid) {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`
}

function centsFrom(value, formatted) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value)
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value)
  if (!formatted) return null
  const digits = formatted.replace(/[^\d.,]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')
  const n = Number.parseFloat(digits)
  if (!Number.isFinite(n)) return null
  return Math.round(n * 100)
}

function quoteFromItem(item, cc) {
  const store = item.store_item
  const appid = Number(item.appid || store?.appid || store?.id)
  if (!appid) return null
  const opt = store?.best_purchase_option
  const final = centsFrom(opt?.final_price_in_cents, opt?.formatted_final_price)
  const initial = centsFrom(opt?.original_price_in_cents, opt?.formatted_original_price) ?? final
  return {
    appid,
    name: store?.name || `App ${appid}`,
    header_image: headerImage(appid),
    type: 'game',
    is_free: Boolean(store?.is_free) || final === 0,
    country_code: cc,
    currency: 'USD',
    initial_cents: initial,
    final_cents: final,
    discount_percent: Number(opt?.discount_pct) || 0,
    store_url: `https://store.steampowered.com/app/${appid}/`,
  }
}

async function steamJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`steam ${res.status}`)
  return res.json()
}

export async function fetchWishlistItems(raw, cc = 'US') {
  const ref = parseWishlistInput(raw)
  if (!ref) {
    throw new Error('Paste a Steam wishlist URL or a 17-digit Steam ID.')
  }
  let rawItems = []
  if (ref.shareToken) {
    for (let start = 0; start < MAX_ITEMS; start += PAGE_SIZE) {
      const payload = {
        steamid: ref.steamid,
        share_token: ref.shareToken,
        start_index: start,
        page_size: PAGE_SIZE,
        context: { language: 'english', country_code: cc },
        filters: {},
        data_request: { include_basic_info: true },
      }
      const url = `https://api.steampowered.com/IWishlistService/GetWishlistSortedFiltered/v1/?input_json=${encodeURIComponent(JSON.stringify(payload))}`
      const data = await steamJson(url)
      const page = data.response?.items || []
      rawItems = rawItems.concat(page)
      if (page.length < PAGE_SIZE) break
    }
  }
  if (!rawItems.length) {
    const data = await steamJson(
      `https://api.steampowered.com/IWishlistService/GetWishlist/v1/?steamid=${encodeURIComponent(ref.steamid)}`,
    )
    rawItems = data.response?.items || []
  }
  if (!rawItems.length) {
    throw new Error(
      'No games found. If the wishlist is private, paste a share link (it includes ?st=…).',
    )
  }
  return rawItems
    .slice(0, MAX_ITEMS)
    .map((row) => quoteFromItem(row, cc))
    .filter(Boolean)
}
