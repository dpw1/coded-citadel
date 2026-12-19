import { parseSteamAppId } from './steamPriceTrackerUrls'

export { parseSteamAppId }

export function getSteamPriceTrackerApiBase() {
  const raw = import.meta.env.VITE_STEAM_PRICE_TRACKER_API_URL
  return raw ? String(raw).replace(/\/$/, '') : ''
}

export function getTurnstileSiteKey() {
  return import.meta.env.VITE_TURNSTILE_SITE_KEY_STEAM_PRICE_TRACKER || ''
}

const TOKEN_KEY = 'steamPriceTrackerManageToken'
const EMAIL_KEY = 'steamPriceTrackerEmail'
const CC_KEY = 'steamPriceTrackerCountry'
const WISHLIST_CACHE_KEY = 'steamPriceTrackerWishlistCache'
const GAME_TARGETS_KEY = 'steamPriceTrackerGameTargets'
const WISHLIST_TTL_MS = 24 * 60 * 60 * 1000

export function getStoredManageToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setStoredManageToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

export function getStoredEmail() {
  try {
    return localStorage.getItem(EMAIL_KEY) || ''
  } catch {
    return ''
  }
}

export function setStoredEmail(email) {
  try {
    if (email) localStorage.setItem(EMAIL_KEY, email)
    window.dispatchEvent(new CustomEvent('spt-email-changed', { detail: email || '' }))
  } catch {
    /* ignore */
  }
}

export function clearStoredEmail() {
  try {
    localStorage.removeItem(EMAIL_KEY)
    window.dispatchEvent(new CustomEvent('spt-email-changed', { detail: '' }))
  } catch {
    /* ignore */
  }
}

export function getStoredCountry() {
  try {
    const cc = localStorage.getItem(CC_KEY) || ''
    return COUNTRY_OPTIONS.some((o) => o.cc === cc) ? cc : ''
  } catch {
    return ''
  }
}

export function setStoredCountry(cc) {
  try {
    if (cc) localStorage.setItem(CC_KEY, cc)
  } catch {
    /* ignore */
  }
}

export function getWishlistCache() {
  try {
    const raw = localStorage.getItem(WISHLIST_CACHE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data?.savedAt || Date.now() - Number(data.savedAt) > WISHLIST_TTL_MS) {
      localStorage.removeItem(WISHLIST_CACHE_KEY)
      return null
    }
    return data
  } catch {
    return null
  }
}

export function setWishlistCache(payload) {
  try {
    if (!payload) {
      localStorage.removeItem(WISHLIST_CACHE_KEY)
      return
    }
    localStorage.setItem(
      WISHLIST_CACHE_KEY,
      JSON.stringify({ ...payload, savedAt: Date.now() }),
    )
  } catch {
    /* ignore */
  }
}

export function getGameTargetsCache() {
  try {
    const raw = localStorage.getItem(GAME_TARGETS_KEY)
    if (!raw) return {}
    const data = JSON.parse(raw)
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}

export function getGameTarget(appid) {
  const all = getGameTargetsCache()
  return all[String(appid)] || null
}

export function setGameTarget(appid, target) {
  try {
    const all = getGameTargetsCache()
    if (!target) delete all[String(appid)]
    else all[String(appid)] = target
    localStorage.setItem(GAME_TARGETS_KEY, JSON.stringify(all))
  } catch {
    /* ignore */
  }
}

export function setGameTargetsCache(map) {
  try {
    const all = getGameTargetsCache()
    for (const [id, target] of Object.entries(map || {})) {
      if (target) all[String(id)] = target
    }
    localStorage.setItem(GAME_TARGETS_KEY, JSON.stringify(all))
  } catch {
    /* ignore */
  }
}

async function api(path, options = {}) {
  const base = getSteamPriceTrackerApiBase()
  if (!base) {
    throw new Error('Steam Price Tracker API URL is not configured yet.')
  }
  const headers = {
    Accept: 'application/json',
    ...(options.headers || {}),
  }
  if (options.body) headers['Content-Type'] = 'application/json'
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 25000)
  try {
    const res = await fetch(`${base}${path}`, {
      ...options,
      headers,
      signal: options.signal || ctrl.signal,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || res.statusText)
    return data
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('That request took too long. Check your connection and try again.')
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

async function searchSteamStore(q, cc) {
  const steam = await fetch(
    `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&cc=${encodeURIComponent(cc)}&l=en`,
  )
  if (!steam.ok) throw new Error('Search failed')
  return { items: mapStoreSearchItems(await steam.json(), cc) }
}

export async function searchGames(q, cc) {
  const base = getSteamPriceTrackerApiBase()
  if (base) {
    try {
      return await api(`/v1/search?q=${encodeURIComponent(q)}&cc=${encodeURIComponent(cc)}`)
    } catch {
      /* fall through */
    }
  }
  try {
    const res = await fetch(
      `/__spt/search?q=${encodeURIComponent(q)}&cc=${encodeURIComponent(cc)}`,
    )
    const text = await res.text()
    if (res.ok && text.trim().startsWith('{')) {
      return { items: mapStoreSearchItems(JSON.parse(text), cc) }
    }
  } catch {
    /* fall through to Steam */
  }
  return searchSteamStore(q, cc)
}

export async function resolveGame(q, cc) {
  const base = getSteamPriceTrackerApiBase()
  if (base) {
    return api(`/v1/resolve?q=${encodeURIComponent(q)}&cc=${encodeURIComponent(cc)}`)
  }
  const appid = parseSteamAppId(q)
  if (appid) {
    const { items } = await searchGames(String(appid), cc)
    const hit = items.find((item) => item.appid === appid)
    return { items: hit ? [hit] : items }
  }
  return searchGames(q, cc)
}

export function fetchPrice(appid, cc) {
  return api(`/v1/price?appid=${appid}&cc=${encodeURIComponent(cc)}`)
}

export async function fetchWishlist(q, cc) {
  const query = `/v1/wishlist?q=${encodeURIComponent(q)}&cc=${encodeURIComponent(cc)}`
  const base = getSteamPriceTrackerApiBase()
  if (base) {
    try {
      return await api(query)
    } catch {
      /* local Vite proxy while the Worker route is not deployed yet */
    }
  }
  const res = await fetch(
    `/__spt/wishlist?q=${encodeURIComponent(q)}&cc=${encodeURIComponent(cc)}`,
  )
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not load that wishlist.')
  return data
}

export function fetchSteamLow(appid, cc) {
  return api(`/v1/low?appid=${appid}&cc=${encodeURIComponent(cc)}`)
}

export function createAlert(body) {
  return api('/v1/alerts', { method: 'POST', body: JSON.stringify(body) })
}

export function requestManageLink(email) {
  return api('/v1/manage-link', { method: 'POST', body: JSON.stringify({ email }) })
}

export function listAlerts(token) {
  return api(`/v1/alerts?token=${encodeURIComponent(token)}`)
}

export function deleteAlert(id, token) {
  return api(`/v1/alerts/${id}?token=${encodeURIComponent(token)}`, { method: 'DELETE' })
}

export function updateAlert(id, token, body) {
  return api(`/v1/alerts/${id}?token=${encodeURIComponent(token)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function rearmAlert(id, token) {
  return api(`/v1/alerts/${id}/rearm?token=${encodeURIComponent(token)}`, { method: 'POST' })
}

export const COUNTRY_OPTIONS = [
  { cc: 'US', currency: 'USD', locale: 'en-US', label: 'United States', flag: 'us' },
  { cc: 'BR', currency: 'BRL', locale: 'pt-BR', label: 'Brazil', flag: 'br' },
  { cc: 'GB', currency: 'GBP', locale: 'en-GB', label: 'United Kingdom', flag: 'gb' },
  { cc: 'CA', currency: 'CAD', locale: 'en-CA', label: 'Canada', flag: 'ca' },
  { cc: 'AU', currency: 'AUD', locale: 'en-AU', label: 'Australia', flag: 'au' },
  { cc: 'DE', currency: 'EUR', locale: 'de-DE', label: 'European Union', flag: 'eu' },
  { cc: 'FR', currency: 'EUR', locale: 'fr-FR', label: 'France', flag: 'fr' },
  { cc: 'JP', currency: 'JPY', locale: 'ja-JP', label: 'Japan', flag: 'jp' },
]

export function currencyForCountry(cc) {
  return COUNTRY_OPTIONS.find((o) => o.cc === cc)?.currency || 'USD'
}

export function localeForCountry(cc) {
  return COUNTRY_OPTIONS.find((o) => o.cc === cc)?.locale
}

export function flagUrl(cc) {
  const opt = COUNTRY_OPTIONS.find((o) => o.cc === cc)
  const code = (opt?.flag || cc || 'us').toLowerCase()
  return `https://flagcdn.com/w40/${code}.png`
}

export function mapStoreSearchItems(raw, cc) {
  return (raw.items || []).slice(0, 8).map((item) => {
    const initial = item.price?.initial ?? null
    const final = item.price?.final ?? null
    const discount =
      initial && final && initial > 0 ? Math.round(((initial - final) / initial) * 100) : 0
    return {
      appid: item.id,
      name: item.name,
      header_image: item.tiny_image || '',
      type: item.type || 'game',
      is_free: !item.price,
      country_code: cc,
      currency: item.price?.currency || 'USD',
      initial_cents: initial,
      final_cents: final,
      discount_percent: discount,
      store_url: `https://store.steampowered.com/app/${item.id}/`,
    }
  })
}

export function decimalSeparator(locale) {
  try {
    const parts = new Intl.NumberFormat(locale || 'en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).formatToParts(1.1)
    return parts.find((p) => p.type === 'decimal')?.value || '.'
  } catch {
    return '.'
  }
}

export function formatAmountInput(cents, locale) {
  if (cents === '' || cents == null || !Number.isFinite(Number(cents))) return ''
  const sep = decimalSeparator(locale)
  const [whole, frac] = (Number(cents) / 100).toFixed(2).split('.')
  return `${whole}${sep}${frac}`
}

export function sanitizeAmountInput(raw, locale) {
  const sep = decimalSeparator(locale)
  const other = sep === ',' ? '.' : ','
  let s = String(raw).replaceAll(other, sep)
  const allowed = sep === '.' ? /[^\d.]/g : /[^\d,]/g
  s = s.replace(allowed, '')
  const i = s.indexOf(sep)
  if (i !== -1) {
    s = s.slice(0, i + 1) + s.slice(i + 1).replaceAll(sep, '')
    const [whole, frac = ''] = s.split(sep)
    return `${whole}${sep}${frac.slice(0, 2)}`
  }
  return s
}

export function parseAmountToCents(raw, locale) {
  const sep = decimalSeparator(locale)
  let s = String(raw).trim()
  if (!s) return ''
  if (sep === ',') s = s.replace(/\./g, '').replace(',', '.')
  else s = s.replace(/,/g, '')
  const n = Number.parseFloat(s)
  if (!Number.isFinite(n)) return ''
  return String(Math.round(n * 100))
}

export function percentOffFromTargetPrice(game, targetCents) {
  const target = Number(targetCents)
  if (targetCents === '' || targetCents == null || !Number.isFinite(target) || target < 0) return null
  const base = game?.initial_cents ?? game?.final_cents
  if (base == null || base <= 0) return null
  if (target >= base) return 0
  const pct = Math.round((1 - target / base) * 100)
  return Math.max(0, Math.min(100, pct))
}

export function sanitizePercentOff(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '')
  if (!digits) return ''
  return String(Math.min(100, Number.parseInt(digits, 10)))
}

export function centsFromPercentOff(game, percentRaw) {
  const pct = Number.parseInt(String(percentRaw ?? '').replace(/\D/g, ''), 10)
  if (!Number.isFinite(pct)) return ''
  const clamped = Math.max(0, Math.min(100, pct))
  const base = game?.initial_cents ?? game?.final_cents
  if (base == null || base <= 0) return ''
  const cents = Math.round(base * (1 - clamped / 100))
  return String(Math.max(0, cents))
}

export function isFreeGame(game) {
  if (!game) return false
  if (game.is_free) return true
  if (game.final_cents == null) return false
  return Number(game.final_cents) === 0
}

export function currencySymbol(currency = 'USD', locale) {
  const loc =
    locale || COUNTRY_OPTIONS.find((o) => o.currency === currency)?.locale || undefined
  try {
    const parts = new Intl.NumberFormat(loc, { style: 'currency', currency }).formatToParts(0)
    return parts.find((p) => p.type === 'currency')?.value || currency
  } catch {
    return currency
  }
}

export function priceHistoryForAlert(history, createdAt) {
  const points = Array.isArray(history)
    ? history.filter((row) => row && row.final_cents != null && Number.isFinite(Number(row.final_cents)))
    : []
  const startMs = Date.parse(createdAt)
  if (!Number.isFinite(startMs) || !points.length) return points
  const before = []
  const after = []
  for (const row of points) {
    const at = Date.parse(row.observed_at)
    if (Number.isFinite(at) && at > startMs) after.push(row)
    else before.push(row)
  }
  const start = before[before.length - 1]
  return start ? [start, ...after] : after
}

export function summarizePriceHistory(history, createdAt) {
  const points = priceHistoryForAlert(history, createdAt)
  const changeCount = Math.max(0, points.length - 1)
  let lastMove = null
  if (points.length >= 2) {
    const previous = Number(points[points.length - 2].final_cents)
    const latest = Number(points[points.length - 1].final_cents)
    lastMove = latest < previous ? 'better' : latest > previous ? 'worse' : 'same'
  }
  let vsStart = null
  if (points.length >= 2) {
    const start = Number(points[0].final_cents)
    const latest = Number(points[points.length - 1].final_cents)
    vsStart = latest < start ? 'better' : latest > start ? 'worse' : 'same'
  }
  return {
    points,
    changeCount,
    lastMove,
    vsStart,
    first: points[0] || null,
    last: points[points.length - 1] || null,
  }
}

export function formatPriceHistoryDate(iso, locale) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return date.toLocaleDateString(locale || 'en-US', { month: 'short', day: 'numeric' })
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

export function formatMoney(cents, currency = 'USD', locale) {
  if (cents == null) return '-'
  const loc =
    locale || COUNTRY_OPTIONS.find((o) => o.currency === currency)?.locale || undefined
  try {
    return new Intl.NumberFormat(loc, { style: 'currency', currency }).format(cents / 100)
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`
  }
}

export function humanCondition(alert, extras = {}) {
  const name = extras.name || alert.apps?.name || alert.name || 'this game'
  const currency =
    extras.currency ||
    alert.currency ||
    alert.app_prices?.currency ||
    currencyForCountry(alert.country_code)
  const locale = extras.locale || localeForCountry(alert.country_code)
  if (alert.kind === 'discount') {
    const pct = alert.threshold_percent ?? alert.threshold
    const initial = extras.initial_cents ?? alert.app_prices?.initial_cents
    const under =
      initial != null ? formatMoney(Math.round(initial * (1 - pct / 100)), currency, locale) : null
    return under
      ? `Email me when ${name} is at least ${pct}% off (under ${under})`
      : `Email me when ${name} is at least ${pct}% off`
  }
  const cents = alert.threshold_cents ?? alert.threshold
  return `Email me when ${name} is ${formatMoney(cents, currency, locale)} or less`
}
