export function parseSteamAppId(input: string): number | null {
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

export function isSteamOrSteamDbUrl(input: string) {
  return /store\.steampowered\.com|steamdb\.info/i.test(String(input || ''))
}

export type WishlistRef = {
  steamid: string
  shareToken: string | null
}

/** Profile URL, share link (`?st=`), or a 17-digit SteamID64. */
export function parseWishlistInput(input: string): WishlistRef | null {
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
      /* not a URL */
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
