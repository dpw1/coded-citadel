import catalog from '../data/userscripts.json'

export const SCRIPTS_BASE_PATH = '/scripts'

export function scriptsIndexPath() {
  return SCRIPTS_BASE_PATH
}

export function scriptPath(slug) {
  if (!slug) return SCRIPTS_BASE_PATH
  return `${SCRIPTS_BASE_PATH}/${slug}`
}

export function isScriptsPath(pathname = '') {
  return pathname === SCRIPTS_BASE_PATH || pathname.startsWith(`${SCRIPTS_BASE_PATH}/`)
}

export function scriptEventSlug(slug) {
  return `script:${slug}`
}

function normalizeScript(raw) {
  if (!raw || typeof raw !== 'object') return null
  const slug = String(raw.slug || '').trim()
  if (!slug) return null
  return {
    ...raw,
    slug,
    name: String(raw.name || slug),
    description: String(raw.description || ''),
    version: String(raw.version || ''),
    matches: Array.isArray(raw.matches) ? raw.matches : [],
    hosts: Array.isArray(raw.hosts) ? raw.hosts : [],
    status: raw.status || 'live',
    file: raw.file || `/scripts/${slug}.user.js`,
    howto: Array.isArray(raw.howto) ? raw.howto : [],
  }
}

const ALL_SCRIPTS = (catalog.scripts ?? []).map(normalizeScript).filter(Boolean)

export function getAllUserscripts() {
  return ALL_SCRIPTS.filter((script) => script.status === 'live')
}

export function getUserscriptBySlug(slug) {
  if (!slug) return null
  return ALL_SCRIPTS.find((script) => script.slug === slug) || null
}

export function getUserscriptHosts(scripts = getAllUserscripts()) {
  const hosts = new Set()
  scripts.forEach((script) => {
    script.hosts.forEach((host) => hosts.add(host))
  })
  return [...hosts].sort((a, b) => a.localeCompare(b))
}

export function scriptFileUrl(script) {
  const file = script?.file || ''
  if (file.startsWith('http')) return file
  const path = file.startsWith('/') ? file : `/${file}`
  if (typeof window === 'undefined') return path
  return `${window.location.origin}${path}`
}

export function formatScriptStat(count) {
  if (count == null || Number.isNaN(Number(count))) return '—'
  const n = Number(count)
  if (n < 1000) return String(n)
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`
}
