import appsData from '../data/apps.json'
import { dedupeAnalyticsSeriesByDate } from './analyticsSeries'
import appsCustomData from '../data/apps-custom-data.json'
import {
  isLikelyEnglish,
  resolveEnglishDisplayName,
  resolveEnglishFilterLabel,
  resolveEnglishTagline,
} from './appDisplayText'

const SLUG_ALIASES = {
  test: 'youtube-comments-exporter',
  'yt-comments-exporter': 'youtube-comments-exporter',
  'youtube-filter-pro-filter-by-views-duration-date-and-more': 'youtube-filter-pro',
  dfkkbbcdbjaecgnaocgfonoodmfmkmmm: 'claude-deep-search',
  'ig-reels-insight': 'custom-data-flgffomd',
  'ig-reels-insight-view-per': 'custom-data-flgffomd',
  ivd: 'custom-data-flgffomd',
  'instagram-dm-export': 'instagram-dm-exporter',
  idme: 'instagram-dm-exporter',
}

export function getAllApps() {
  return pinAppLast(appsData.apps ?? [])
}

/** Discontinued: still in the extensions list, not counted in the live app total. */
export const PIN_LAST_APP_SLUG = 'save-directly-to-drive'
export const PIN_LAST_APP_CHROME_ID = 'jadjgiiaompdjacagaomgogdihbpgcpg'

export function isPinnedLastApp(appOrItem) {
  if (!appOrItem) return false
  const slug = appOrItem.slug
  const key = appOrItem.key
  const id = appOrItem.chromeExtensionId ?? appOrItem.id
  const name = String(appOrItem.name ?? '')
  return (
    slug === PIN_LAST_APP_SLUG ||
    key === PIN_LAST_APP_SLUG ||
    key === PIN_LAST_APP_CHROME_ID ||
    id === PIN_LAST_APP_CHROME_ID ||
    name.startsWith('Save to Google Drive')
  )
}

/** Active storefront apps. Discontinued apps stay in the catalog but are not counted here. */
export function isAppListed(app) {
  if (!app) return false
  if (app.listed === false) return false
  if (isPinnedLastApp(app)) return false
  return true
}

export function isAppDiscontinued(app) {
  return Boolean(app) && !isAppListed(app) && isPinnedLastApp(app)
}

export function sortAppsByUsers(apps) {
  return [...(apps ?? [])].sort(
    (a, b) => (appActiveUsers(b) ?? 0) - (appActiveUsers(a) ?? 0),
  )
}

/** Extensions shown on the site, most users first, discontinued last. */
export function getListedApps() {
  return pinAppLast(
    sortAppsByUsers(
      getAllApps().filter((app) => isAppListed(app) || isAppDiscontinued(app)),
    ),
  )
}

/** Move Save to Google Drive to the end while preserving relative order of the rest. */
export function pinAppLast(apps) {
  if (!Array.isArray(apps) || apps.length < 2) return apps ? [...apps] : []
  const list = [...apps]
  const pinIndex = list.findIndex(isPinnedLastApp)
  if (pinIndex === -1 || pinIndex === list.length - 1) return list
  const [pinned] = list.splice(pinIndex, 1)
  list.push(pinned)
  return list
}

/** ISO date (YYYY-MM-DD) when apps.json was last generated from Chrome exports. */
export function getAppsUpdatedAt() {
  return appsData.updatedAt ?? null
}

export function resolveAppSlug(slug) {
  return SLUG_ALIASES[slug] ?? slug
}

export function getAppBySlug(slug) {
  const resolved = resolveAppSlug(slug)
  return appsData.apps.find((app) => app.slug === resolved) ?? null
}

/** Resolve an app from a `source` query value (extension slug or Chrome Web Store ID). */
export function getAppBySource(source) {
  const trimmed = String(source ?? '').trim()
  if (!trimmed) return null

  const bySlug = getAppBySlug(trimmed)
  if (bySlug) return bySlug

  return (
    appsData.apps.find((app) => app.chromeExtensionId === trimmed) ?? null
  )
}

export function isAppLive(app) {
  return app?.status === 'live'
}

export function appStoreUrl(app) {
  const url = app?.chromeStoreUrl
  return url && url !== '#' ? url : null
}

export function appCardSummary(app) {
  return appTagline(app)
}

/** Homepage extension cards — Chrome Web Store tagline before scraped description. */
export function appHomeExtensionSummary(app) {
  return appTagline(app, { preferStoreTagline: true })
}

/** Public-facing tagline — always English when possible. */
export function appTagline(app, options) {
  const custom = findCustomAppEntry(app)
  if (custom?.tagline && isLikelyEnglish(custom.tagline)) {
    return custom.tagline.trim()
  }
  return resolveEnglishTagline(app, options)
}

/** Short label for filters and compact UI (Chrome listing title before colon). */
export function appFilterLabel(app) {
  return resolveEnglishFilterLabel(app)
}

/** Full public extension title (store name with YT/IG → YouTube/Instagram). */
export function appDisplayName(app) {
  return resolveEnglishDisplayName(app)
}

export function appIconUrl(app) {
  return app.chromeExtensionIcon || null
}

/** Match a portfolio/changelog list item to a full app record. */
export function resolveAppCatalogEntry(item) {
  if (!item) return null
  const id = item.chromeExtensionId ?? item.key
  const slug = item.slug

  return (
    getAllApps().find(
      (app) =>
        (id && app.chromeExtensionId === id) ||
        (slug && app.slug === slug) ||
        (item.key && app.slug === item.key),
    ) ?? null
  )
}

/** Attach chrome store icon URL from apps.json when missing on a lightweight app row. */
export function withAppIcon(item) {
  if (!item) return item
  if (item.iconUrl) return item

  const catalog = resolveAppCatalogEntry(item)
  return {
    ...item,
    name: item.name ?? catalog?.name,
    iconUrl: catalog ? appIconUrl(catalog) : null,
  }
}

/** Build/deploy duration from apps.json or apps-custom-data.json. */
export function appEstimatedTime(app) {
  if (app?.estimatedTime) return app.estimatedTime

  const custom = (appsCustomData.apps ?? []).find(
    (entry) =>
      entry.slug === app?.slug ||
      entry.id === app?.chromeExtensionId,
  )
  return custom?.estimatedTime ?? null
}

/** AI prompt count from apps.json or apps-custom-data.json. */
export function appPrompts(app) {
  if (app?.prompts != null) return app.prompts

  const custom = (appsCustomData.apps ?? []).find(
    (entry) =>
      entry.slug === app?.slug ||
      entry.id === app?.chromeExtensionId,
  )
  return custom?.prompts ?? null
}

function findCustomAppEntry(app) {
  return (appsCustomData.apps ?? []).find(
    (entry) =>
      entry.slug === app?.slug ||
      entry.id === app?.chromeExtensionId,
  )
}

const CATEGORY_LABELS = {
  'social media': 'Social Media',
  productivity: 'Productivity',
  'ai assistant': 'AI Assistant',
}

/** Normalize category labels from apps.json or apps-custom-data.json. */
export function normalizeAppCategory(value) {
  if (!value || typeof value !== 'string') return 'Productivity'
  const trimmed = value.trim()
  return CATEGORY_LABELS[trimmed.toLowerCase()] ?? trimmed
}

/** Category from apps-custom-data.json, falling back to apps.json. */
export function appCategory(app) {
  const custom = findCustomAppEntry(app)
  return normalizeAppCategory(custom?.category ?? app?.category)
}

/** Tags from apps-custom-data.json (e.g. chromeExtension, youtube). */
export function appTags(app) {
  const custom = findCustomAppEntry(app)
  const tags = custom?.tags ?? app?.tags
  return Array.isArray(tags) ? tags : []
}

/** Related app slugs from apps-custom-data.json. */
export function appRelatedSlugs(app) {
  const custom = findCustomAppEntry(app)
  const related = custom?.related ?? app?.related
  return Array.isArray(related) ? related.filter((slug) => typeof slug === 'string' && slug) : []
}

/** Resolved related app records (live order preserved from custom data). */
export function appRelatedApps(app) {
  return appRelatedSlugs(app)
    .map((slug) => getAppBySlug(slug))
    .filter((related) => related && isAppListed(related))
}

const GENERIC_APP_TAGS = new Set(['chromeExtension'])

/** Slug fallbacks when apps-custom-data.json has no platform tags yet. */
const PLATFORM_SLUG_FALLBACKS = {
  youtube: new Set(['custom-data-gflljmlm']),
  instagram: new Set(['custom-data']),
}

/** Listed apps for a social platform nav group (`youtube` | `instagram`). */
export function getAppsForPlatform(platform) {
  const key = String(platform ?? '').toLowerCase()
  if (key !== 'youtube' && key !== 'instagram') return []

  const slugFallback = PLATFORM_SLUG_FALLBACKS[key] ?? new Set()

  return sortAppsByUsers(
    getListedApps().filter((app) => {
      if (slugFallback.has(app.slug)) return true
      const tags = appTags(app).map((tag) => String(tag).toLowerCase())
      if (tags.includes(key)) return true
      const haystack = `${app.slug} ${app.name ?? ''}`.toLowerCase()
      return haystack.includes(key)
    }),
  )
}

/** Live apps that share tags with the given app (best overlap first). */
export function appSimilarByTags(app, limit = 3) {
  if (!app) return []

  const tagSet = new Set(
    appTags(app).filter((tag) => tag && !GENERIC_APP_TAGS.has(tag)),
  )
  if (!tagSet.size) return []

  return sortAppsByUsers(
    getAllApps()
      .filter((candidate) => candidate.slug !== app.slug && isAppLive(candidate) && isAppListed(candidate))
      .map((candidate) => {
        const overlap = appTags(candidate).filter((tag) => tagSet.has(tag)).length
        return { candidate, overlap }
      })
      .filter(({ overlap }) => overlap > 0)
      .sort((a, b) => b.overlap - a.overlap)
      .slice(0, limit)
      .map(({ candidate }) => candidate),
  )
}

/** How-to-use YouTube URL from apps-custom-data.json (empty until provided). */
export function appYoutubeHowToUse(app) {
  const custom = findCustomAppEntry(app)
  const url = custom?.youtubeHowToUse ?? app?.youtubeHowToUse ?? ''
  return typeof url === 'string' && url.trim() ? url.trim() : null
}

/** Build-generated quick start HTML (`<ul><li>…</li></ul>`). */
export function appQuickStart(app) {
  const html = app?.quickStart
  return typeof html === 'string' && html.trim() ? html.trim() : null
}

/** Parse quickStart HTML into step objects for rendering. */
export function parseQuickStartSteps(html) {
  if (!html || typeof html !== 'string') return []

  const items = []
  const liRe = /<li\b[^>]*>([\s\S]*?)<\/li>/gi
  let match

  while ((match = liRe.exec(html)) !== null) {
    const inner = match[1]?.trim()
    if (inner) items.push({ html: inner })
  }

  return items
}

/** Build-story YouTube URL from apps.json or apps-custom-data.json. */
export function appBuildYoutubeUrl(app) {
  if (app?.youtube && youtubeEmbedId(app.youtube)) return app.youtube

  const custom = findCustomAppEntry(app)
  if (custom?.youtube && youtubeEmbedId(custom.youtube)) return custom.youtube

  return null
}

/** GitHub repo URL from apps.json or apps-custom-data.json. */
export function appGithubUrl(app) {
  if (app?.github) return app.github

  const custom = findCustomAppEntry(app)
  return custom?.github ?? null
}

export function formatRevenue(total) {
  const value = Number(total) || 0
  const cents = Math.round(value * 100)
  const hasCents = cents % 100 !== 0
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  })}`
}

export {
  getAnnouncementBarStats,
  getHomeStats,
  getSiteStats,
  getSiteStatsHeadlines,
  initSiteStats,
} from './siteStats'

/** Day 1 of the public journey — May 12, 2026 at local midnight. */
const JOURNEY_DAY_ONE = new Date(2026, 4, 12)
const MS_PER_DAY = 24 * 60 * 60 * 1000

function startOfLocalDay(ms) {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Inclusive day count since journey start (Day 1 on May 12, 2026). */
export function getDaysIntoJourney(now = Date.now()) {
  const elapsed = Math.floor(
    (startOfLocalDay(now) - startOfLocalDay(JOURNEY_DAY_ONE)) / MS_PER_DAY,
  )
  if (elapsed < 0) return null
  return elapsed + 1
}

/** Display label for journey Day 1 (e.g. "May 12, 2026"). */
export function getJourneyStartDateLabel() {
  return JOURNEY_DAY_ONE.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function analyticsActiveUsers(analytics) {
  if (!analytics) return 0
  const series = getWeeklyUsersSeries(analytics)
  if (series.length) {
    return series[series.length - 1].total ?? 0
  }
  return analytics.enabledVsDisabled?.enabled ?? 0
}

export function appActiveUsers(app) {
  if (!isAppLive(app) || !app.analytics) return null
  return analyticsActiveUsers(app.analytics)
}

export function appCardInstalls(app) {
  if (!isAppLive(app)) return null
  const series = getInstallationsSeries(app.analytics)
  if (series.length) return installationsTotal(series)
  const installs = app.analytics?.totalInstalls
  return installs != null ? installs : 0
}

export function appCardRevenue(app) {
  if (!isAppLive(app)) return null
  if (app.revenue != null) return app.revenue
  return app.price === 'Free' ? '$0' : '—'
}

export function splitAppTitle(name) {
  const parts = name.trim().split(/\s+/)
  if (parts.length <= 1) return { main: name, accent: '' }
  const accent = parts.pop()
  return { main: parts.join(' '), accent }
}

export function formatAppDate(iso) {
  if (!iso) return '—'
  const raw = String(iso).trim()
  const d = raw.includes('T') ? new Date(raw) : new Date(`${raw}T12:00:00`)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
}

/** e.g. Jun 22, 2026, 12h31pm — includes time when the value is a full ISO timestamp. */
export function formatAnalyticsTimestamp(iso) {
  if (!iso) return '—'
  const raw = String(iso).trim()
  const hasTime = raw.includes('T')
  const d = hasTime ? new Date(raw) : new Date(`${raw}T12:00:00`)
  if (Number.isNaN(d.getTime())) return '—'

  const datePart = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  if (!hasTime) return datePart

  let hours = d.getHours()
  const minutes = d.getMinutes()
  const ampm = hours >= 12 ? 'pm' : 'am'
  hours = hours % 12 || 12
  const minStr = minutes < 10 ? `0${minutes}` : String(minutes)
  return `${datePart}, ${hours}h${minStr}${ampm}`
}

/** Display label for enabled/disabled snapshot date (`dd-mm-yyyy` or ISO). */
export function formatEnabledVsDisabledDate(enabledVsDisabled) {
  const raw = enabledVsDisabled?.date
  if (!raw) return null
  if (/^\d{2}-\d{2}-\d{4}$/.test(raw)) {
    return formatAppDate(installDateToIso(raw))
  }
  return formatAppDate(raw)
}

export function formatWeekLabel(week) {
  if (!week) return ''
  const d = new Date(`${week}T12:00:00`)
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
}

/** `dd-mm-yyyy` from extractor → ISO date for charts */
export function installDateToIso(ddMmYyyy) {
  const [d, m, y] = ddMmYyyy.split('-')
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
}

const INSTALL_LOOKBACK_DAYS = 7

function baselineDateIsoLocal(now = Date.now()) {
  const d = new Date(now - INSTALL_LOOKBACK_DAYS * MS_PER_DAY)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Sum installs on or before baselineDate from daily installation rows. */
export function computeInstallsDelta7dFromApps(apps, baselineDateIso = baselineDateIsoLocal()) {
  let currentTotal = 0
  let baselineTotal = 0

  for (const app of apps.filter(isAppLive)) {
    const now = app.analytics?.totalInstalls ?? 0
    currentTotal += now

    let baseline = 0
    for (const row of app.analytics?.installations ?? []) {
      if (!row?.date) continue
      const iso = installDateToIso(row.date)
      if (iso <= baselineDateIso) baseline += row.total ?? 0
    }
    baselineTotal += baseline
  }

  return {
    totalInstalls: currentTotal,
    baselineTotalInstalls: baselineTotal,
    installsDelta7d: currentTotal - baselineTotal,
  }
}

export function formatInstallDate(ddMmYyyy) {
  if (!ddMmYyyy) return ''
  const d = new Date(`${installDateToIso(ddMmYyyy)}T12:00:00`)
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
}

export function getInstallationsSeries(analytics) {
  return dedupeAnalyticsSeriesByDate(analytics?.installations ?? [])
}

/** Display string from custom data, or ISO date from earliest install day in analytics. */
export function appCreatedDate(app) {
  if (app?.created) return app.created
  const series = getInstallationsSeries(app?.analytics)
  if (!series.length) return null
  let earliest = null
  for (const row of series) {
    if (!row?.date) continue
    const iso = installDateToIso(row.date)
    if (!earliest || iso < earliest) earliest = iso
  }
  return earliest
}

export function formatAppCreatedDate(app) {
  if (app?.created) return app.created
  return formatAppDate(appCreatedDate(app))
}

/** Parse the app's Chrome Web Store publish date for relative labels. */
export function parseAppPublishedAt(app) {
  const raw = appCreatedDate(app)
  if (!raw) return null

  const value = String(raw).trim()
  const parsed = value.includes('T')
    ? new Date(value)
    : /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00`)
      : new Date(value)

  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

function startOfLocalDayMs(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Human-readable publish age, e.g. "Published 3 days ago". */
export function formatAppPublishedAgo(app) {
  const published = parseAppPublishedAt(app)
  if (!published) return null

  const days = Math.floor(
    (startOfLocalDayMs(Date.now()) - startOfLocalDayMs(published)) / MS_PER_DAY,
  )

  if (days <= 0) return 'Published today'
  if (days === 1) return 'Published yesterday'
  return `Published ${days} days ago`
}

export function getWeeklyUsersSeries(analytics) {
  return dedupeAnalyticsSeriesByDate(analytics?.weeklyUsers ?? [])
}

export function getPageViewsSeries(analytics) {
  return dedupeAnalyticsSeriesByDate(analytics?.pageViewsOverTime ?? [])
}

export function getImpressionsSeries(analytics) {
  return dedupeAnalyticsSeriesByDate(analytics?.impressionsAcrossChromeWebStore ?? [])
}

export function analyticsSeriesTotal(series) {
  return series.reduce((sum, row) => sum + (row.total ?? 0), 0)
}

function seriesPointValue(row) {
  return row?.total ?? row?.count ?? 0
}

function isoFromLocalDate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function addDaysToIso(iso, days) {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return isoFromLocalDate(d)
}

function seriesTotalsByIso(series) {
  const byIso = new Map()
  for (const row of series ?? []) {
    if (!row?.date) continue
    byIso.set(installDateToIso(row.date), seriesPointValue(row))
  }
  return byIso
}

function sumSeriesForDaysEnding(byIso, endIso, dayCount) {
  let sum = 0
  for (let i = 0; i < dayCount; i++) {
    sum += byIso.get(addDaysToIso(endIso, -i)) ?? 0
  }
  return sum
}

/** Compare a 7-day total ending on the latest day vs the prior 7-day window. */
export function analyticsSeriesWeekDelta(series, windowDays = 7) {
  const byIso = seriesTotalsByIso(series)
  if (!byIso.size) return null

  const lastIso = [...byIso.keys()].sort().pop()
  const last = sumSeriesForDaysEnding(byIso, lastIso, windowDays)
  const prevEndIso = addDaysToIso(lastIso, -windowDays)
  const prev = sumSeriesForDaysEnding(byIso, prevEndIso, windowDays)

  if (!prev) return null
  const pct = Math.round(((last - prev) / prev) * 100)
  return { pct, last, prev }
}

/** Compare snapshot value at the latest day vs ~7 days earlier (for cumulative series). */
export function analyticsSnapshotWeekDelta(series, lookbackDays = 7) {
  const byIso = seriesTotalsByIso(series)
  if (!byIso.size) return null

  const lastIso = [...byIso.keys()].sort().pop()
  const last = byIso.get(lastIso)
  const targetPrevIso = addDaysToIso(lastIso, -lookbackDays)

  let prev = byIso.get(targetPrevIso)
  if (prev == null) {
    for (const iso of [...byIso.keys()].sort().reverse()) {
      if (iso <= targetPrevIso) {
        prev = byIso.get(iso)
        break
      }
    }
  }

  if (prev == null || !prev) return null
  const pct = Math.round(((last - prev) / prev) * 100)
  return { pct, last, prev }
}

export function analyticsSeriesDelta(series) {
  if (!series?.length || series.length < 2) return null
  const prev = seriesPointValue(series[series.length - 2])
  const last = seriesPointValue(series[series.length - 1])
  if (!prev) return null
  const pct = Math.round(((last - prev) / prev) * 100)
  return { pct, last, prev }
}

export function installationsTotal(series) {
  return series.reduce((sum, row) => sum + (row.total ?? 0), 0)
}

export function installationsDelta(series) {
  return analyticsSeriesWeekDelta(series)
}

export function formatNumber(n) {
  return Number(n).toLocaleString('en-US')
}

export function formatLabel(key) {
  const labels = {
    other: 'Other',
    chromeWebStore: 'Chrome Web Store',
    google: 'Google',
    direct: 'Direct',
  }
  if (labels[key]) return labels[key]
  if (/^[A-Z]{2}$/.test(key)) return key
  return key.charAt(0).toUpperCase() + key.slice(1)
}

export function titleCaseAudience(value) {
  return value
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export function weeklyUsersDelta(weeklyUsers) {
  return analyticsSeriesDelta(weeklyUsers)
}

export function totalUsersDelta(analytics) {
  return analyticsSnapshotWeekDelta(getWeeklyUsersSeries(analytics))
}

export function pageViewsDelta(analytics) {
  return analyticsSeriesWeekDelta(getPageViewsSeries(analytics))
}

export function impressionsDelta(analytics) {
  return analyticsSeriesWeekDelta(getImpressionsSeries(analytics))
}

export function youtubeEmbedId(url) {
  if (!url || url === '#') return null
  try {
    const u = new URL(url)
    let id = null
    if (u.hostname.includes('youtu.be')) {
      id = u.pathname.replace(/^\//, '').split('/')[0]
    } else {
      id = u.searchParams.get('v')
    }
    if (!id || !/^[\w-]{11}$/.test(id) || /^1234567890/i.test(id)) return null
    return id
  } catch {
    return null
  }
}

/** Valid promotional YouTube URL for the hero (Chrome listing video, then custom/build URLs). */
export function appHeroYoutubeUrl(app) {
  const listingUrl = app?.buildStory?.youtubeUrl
  if (youtubeEmbedId(listingUrl)) return listingUrl
  return appBuildYoutubeUrl(app)
}

/** Store screenshot used when there is no YouTube promo video in the hero. */
export function appHeroPreviewUrl(app) {
  const shot = app?.screenshots?.[0]
  return typeof shot === 'string' && shot.startsWith('http') ? shot : null
}

/** Screenshots for the gallery — deduped and excluding the hero preview when it is already shown. */
export function appGalleryScreenshots(app) {
  const seen = new Set()
  const deduped = (app?.screenshots ?? []).filter((url) => {
    if (!url || typeof url !== 'string' || !url.startsWith('http')) return false
    if (seen.has(url)) return false
    seen.add(url)
    return true
  })

  if (appHeroYoutubeUrl(app)) return deduped

  const preview = appHeroPreviewUrl(app)
  if (!preview) return deduped

  return deduped.filter((url) => url !== preview)
}
