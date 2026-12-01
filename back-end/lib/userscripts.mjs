/**
 * Node-side loader for public userscripts (sitemap, prerender, generate).
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..', '..')
const CATALOG_FILE = join(ROOT, 'src', 'data', 'userscripts.json')

export const SCRIPTS_BASE_PATH = '/scripts'

export function loadUserscriptCatalog() {
  try {
    if (!existsSync(CATALOG_FILE)) return []
    const data = JSON.parse(readFileSync(CATALOG_FILE, 'utf8'))
    return Array.isArray(data.scripts) ? data.scripts.filter((s) => s?.slug) : []
  } catch {
    return []
  }
}

export function getLiveUserscriptSlugs() {
  return loadUserscriptCatalog()
    .filter((script) => (script.status || 'live') === 'live')
    .map((script) => script.slug)
}

export function defaultUserscriptsSourceDir() {
  return resolve(ROOT, '..', 'violent-monkey-scripts')
}

const HOWTO_IMAGE_PATH =
  /((?:[A-Za-z]:[\\/]|\/)[^\s]+\.(?:jpe?g|png|webp|gif))$/i

function peelHowToImage(text) {
  const trimmed = String(text || '').trim()
  const bang = trimmed.match(/^(.*?)\s*!\[.*?\]\((.+)\)$/)
  if (bang) return { text: bang[1].trim(), imageSource: bang[2].trim() }
  const at = trimmed.match(/^(.*?)\s+@image\s+(.+)$/i)
  if (at) return { text: at[1].trim(), imageSource: at[2].trim() }
  const path = trimmed.match(new RegExp(`^(.*?)\\s+${HOWTO_IMAGE_PATH.source}`, 'i'))
  if (path) return { text: path[1].trim(), imageSource: path[2].trim() }
  return { text: trimmed, imageSource: null }
}

function isHowToImageOnlyLine(line) {
  const hit =
    line.match(/^@image\s+(.+)$/i) ||
    line.match(/^!\[.*?\]\((.+)\)$/) ||
    line.match(new RegExp(`^${HOWTO_IMAGE_PATH.source}`, 'i'))
  return hit ? hit[1].trim() : null
}

export function parseHowToMarkdown(text) {
  const segments = []
  const source = String(text || '')
  const re = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g
  let last = 0
  let match
  while ((match = re.exec(source))) {
    if (match.index > last) segments.push({ text: source.slice(last, match.index) })
    segments.push({ text: match[1], href: match[2] })
    last = match.index + match[0].length
  }
  if (last < source.length) segments.push({ text: source.slice(last) })
  return segments.length ? segments : [{ text: source }]
}

export function linkifyHowToText(text, { href, hostLabel } = {}) {
  const parsed = parseHowToMarkdown(text)
  if (parsed.some((part) => part.href)) return parsed
  const label = String(hostLabel || '').trim()
  const url = String(href || '').trim()
  if (!label || !url) return parsed
  const re = new RegExp(`((?:go to|open|visit)\\s+)(${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'i')
  const hit = String(text).match(re)
  if (!hit) return parsed
  const start = hit.index
  const mid = start + hit[1].length
  const end = start + hit[0].length
  const out = []
  if (start > 0) out.push({ text: text.slice(0, start) })
  out.push({ text: text.slice(start, mid) })
  out.push({ text: text.slice(mid, end), href: url })
  if (end < text.length) out.push({ text: text.slice(end) })
  return out
}

export function originFromMatch(pattern) {
  if (!pattern) return null
  try {
    const cleaned = String(pattern)
      .replace(/^\*:\/\//, 'https://')
      .replace(/\*/g, '')
    const url = new URL(cleaned.includes('://') ? cleaned : `https://${cleaned}`)
    return `${url.protocol}//${url.host}/`
  } catch {
    return null
  }
}

export function parseHowToSteps(source) {
  const block = source.match(/\/\/\s*==CC-HowTo==([\s\S]*?)\/\/\s*==\/CC-HowTo==/)
  if (!block) return []

  const steps = []
  for (const raw of block[1].split('\n')) {
    const line = raw.replace(/^\s*\/\/\s?/, '').trim()
    if (!line) continue

    const imageOnly = isHowToImageOnlyLine(line)
    if (imageOnly && steps.length) {
      steps[steps.length - 1].imageSource = imageOnly
      continue
    }

    const stepHit = line.match(/^(\d+)[.)]\s+(.+)$/)
    if (!stepHit) continue

    const peeled = peelHowToImage(stepHit[2].trim())
    steps.push({
      n: Number(stepHit[1]),
      text: peeled.text,
      imageSource: peeled.imageSource,
    })
  }

  return steps
}

export function parseUserscriptHeader(source) {
  const block = source.match(/\/\/\s*==UserScript==([\s\S]*?)\/\/\s*==\/UserScript==/)
  if (!block) return {}
  const meta = {}
  const matches = []
  for (const line of block[1].split('\n')) {
    const hit = line.match(/^\/\/\s*@(\S+)\s+(.+?)\s*$/)
    if (!hit) continue
    const key = hit[1]
    const value = hit[2].trim()
    if (key === 'match' || key === 'include') {
      matches.push(value)
      continue
    }
    if (meta[key] == null) meta[key] = value
  }
  return { ...meta, matches }
}

export function hostLabelFromMatch(pattern) {
  if (!pattern) return null
  try {
    const cleaned = String(pattern)
      .replace(/^\*:\/\//, 'https://')
      .replace(/\*/g, 'x')
    const url = new URL(cleaned.includes('://') ? cleaned : `https://${cleaned}`)
    const host = url.hostname.replace(/^www\./, '').replace(/^x\./, '')
    const parts = host.split('.').filter(Boolean)
    const base = parts.length >= 2 ? parts[parts.length - 2] : parts[0]
    if (!base) return null
    return base.charAt(0).toUpperCase() + base.slice(1)
  } catch {
    return null
  }
}

export function slugFromFilename(filename) {
  return String(filename)
    .replace(/\.user\.js$/i, '')
    .replace(/\.js$/i, '')
    .trim()
}

export function listUserscriptFiles(dir) {
  if (!dir || !existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => name.endsWith('.user.js'))
    .map((name) => join(dir, name))
}
