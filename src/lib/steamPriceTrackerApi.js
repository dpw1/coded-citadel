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
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || res.statusText)
  return data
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
  { cc: 'DE', currency: 'EUR', locale: 'de-DE', label: 'Germany', flag: 'de' },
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

export function formatMoney(cents, currency = 'USD', locale) {
  if (cents == null) return '—'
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
  const currency = extras.currency || alert.currency || 'USD'
  if (alert.kind === 'discount') {
    const pct = alert.threshold_percent ?? alert.threshold
    const initial = extras.initial_cents
    const under =
      initial != null ? formatMoney(Math.round(initial * (1 - pct / 100)), currency) : null
    return under
      ? `Email me when ${name} is at least ${pct}% off (under ${under})`
      : `Email me when ${name} is at least ${pct}% off`
  }
  const cents = alert.threshold_cents ?? alert.threshold
  return `Email me when ${name} is ${formatMoney(cents, currency)} or less`
}
