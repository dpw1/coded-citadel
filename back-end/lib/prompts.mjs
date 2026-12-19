/**
 * Node-side loader for public prompts (sitemap, prerender, generate).
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..', '..')
const CATALOG_FILE = join(ROOT, 'src', 'data', 'prompts.json')

export const PROMPTS_BASE_PATH = '/prompts'
export const PROMPTS_SOURCE_DIR = join(ROOT, 'prompts')

export function loadPromptCatalog() {
  try {
    if (!existsSync(CATALOG_FILE)) return []
    const data = JSON.parse(readFileSync(CATALOG_FILE, 'utf8'))
    return Array.isArray(data.prompts) ? data.prompts.filter((p) => p?.slug) : []
  } catch {
    return []
  }
}

export function getLivePromptSlugs() {
  return loadPromptCatalog()
    .filter((prompt) => (prompt.status || 'live') === 'live')
    .map((prompt) => prompt.slug)
}

export function listPromptFiles(dir = PROMPTS_SOURCE_DIR) {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => name.toLowerCase().endsWith('.txt'))
    .map((name) => join(dir, name))
}

export function slugFromPromptFilename(filePath) {
  const name = String(filePath || '')
    .replace(/\\/g, '/')
    .split('/')
    .pop()
  return name.replace(/\.txt$/i, '')
}

function unquote(value) {
  const trimmed = String(value || '').trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

export function parsePromptFile(raw) {
  const text = String(raw || '').replace(/^\uFEFF/, '')
  const lines = text.split(/\r?\n/)
  const sepIndex = lines.findIndex((line) => line.trim() === '|||')
  const headerLines = sepIndex === -1 ? [] : lines.slice(0, sepIndex)
  const body = (sepIndex === -1 ? lines : lines.slice(sepIndex + 1)).join('\n').replace(/^\n/, '')

  const meta = {}
  for (const line of headerLines) {
    const match = line.match(/^\s*([A-Za-z][\w-]*)\s*:\s*(.*)$/)
    if (!match) continue
    meta[match[1].toLowerCase()] = unquote(match[2])
  }

  const youtube = String(meta.youtube || meta.tutorial || '').trim()
  return {
    title: String(meta.title || '').trim(),
    subtitle: String(meta.subtitle || '').trim(),
    youtube: youtube || '',
    body,
  }
}
