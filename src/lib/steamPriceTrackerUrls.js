/**
 * Canonical copy also lives in workers/steam-price-tracker-api/src/steam/urls.ts
 * Keep URL → appid parsing in sync.
 */

export function parseSteamAppId(input) {
  const raw = String(input || '').trim()
  if (!raw) return null
  const store = raw.match(/store\.steampowered\.com\/(?:app|bundle|sub)\/(\d+)/i)
  if (store) return Number(store[1])
  const db = raw.match(/steamdb\.info\/(?:app|sub|bundle)\/(\d+)/i)
  if (db) return Number(db[1])
  const steam = raw.match(/steam:\/\/(?:rungameid|store)\/(\d+)/i)
  if (steam) return Number(steam[1])
  if (/^\d{1,10}$/.test(raw)) return Number(raw)
  return null
}

export function isSteamOrSteamDbUrl(input) {
  return /store\.steampowered\.com|steamdb\.info/i.test(String(input || ''))
}
