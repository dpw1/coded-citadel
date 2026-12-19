import catalog from '../data/prompts.json'

export const PROMPTS_BASE_PATH = '/prompts'

export function promptsIndexPath() {
  return PROMPTS_BASE_PATH
}

export function promptPath(slug) {
  if (!slug) return PROMPTS_BASE_PATH
  return `${PROMPTS_BASE_PATH}/${slug}`
}

export function isPromptsPath(pathname = '') {
  return pathname === PROMPTS_BASE_PATH || pathname.startsWith(`${PROMPTS_BASE_PATH}/`)
}

function normalizePrompt(raw) {
  if (!raw || typeof raw !== 'object') return null
  const slug = String(raw.slug || '').trim()
  if (!slug) return null
  return {
    ...raw,
    slug,
    title: String(raw.title || slug),
    subtitle: String(raw.subtitle || ''),
    youtube: String(raw.youtube || '').trim(),
    status: raw.status || 'live',
    file: raw.file || `/prompts/${slug}.txt`,
  }
}

const ALL_PROMPTS = (catalog.prompts ?? []).map(normalizePrompt).filter(Boolean)

export function getAllPrompts() {
  return ALL_PROMPTS.filter((prompt) => prompt.status === 'live')
}

export function getPromptBySlug(slug) {
  if (!slug) return null
  return ALL_PROMPTS.find((prompt) => prompt.slug === slug) || null
}

export function promptFileUrl(prompt) {
  const file = prompt?.file || ''
  if (file.startsWith('http')) return file
  const path = file.startsWith('/') ? file : `/${file}`
  if (typeof window === 'undefined') return path
  return `${window.location.origin}${path}`
}
