/**
 * Copy ViolentMonkey userscripts into public/scripts and write src/data/userscripts.json.
 *
 * Default source: GitHub dpw1/violent-monkey-scripts (main), cached under .cache/.
 * Override: USERSCRIPTS_DIR (local folder) or USERSCRIPTS_FROM_GITHUB=0 (sibling folder).
 *
 * Set USERSCRIPTS_REQUIRED=1 (publish-to-github.bat) to fail if sources cannot be loaded.
 */

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  fetchUserscriptsFromGithub,
  shouldFetchUserscriptsFromGithub,
} from './lib/fetch-userscripts-from-github.mjs'
import { loadEnv } from './lib/load-env.mjs'
import { optimizeUserscriptVideo } from './lib/optimize-userscript-video.mjs'
import {
  defaultUserscriptsSourceDir,
  hostLabelFromMatch,
  linkifyHowToText,
  listUserscriptFiles,
  originFromMatch,
  parseHowToSteps,
  parseUserscriptHeader,
  slugFromFilename,
} from './lib/userscripts.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const OUT_PUBLIC = join(ROOT, 'public', 'scripts')
const OUT_JSON = join(ROOT, 'src', 'data', 'userscripts.json')
const CUSTOM_JSON = join(ROOT, 'src', 'data', 'userscripts-custom-data.json')
const SITE_URL = (process.env.SITE_URL || 'https://codedcitadel.com').replace(/\/$/, '')

function displayName(rawName, slug) {
  const name = String(rawName || '').replace(/^codedCitadel\s*[—–-]\s*/i, '').trim()
  return name || slug
}

function loadCustomData() {
  try {
    if (!existsSync(CUSTOM_JSON)) return {}
    const data = JSON.parse(readFileSync(CUSTOM_JSON, 'utf8'))
    return data.scripts && typeof data.scripts === 'object' ? data.scripts : {}
  } catch {
    return {}
  }
}

function resolveHowtoImageFile(scriptFilePath, imageSource) {
  if (!imageSource) return null
  const trimmed = String(imageSource).trim()
  if (!trimmed || trimmed.startsWith('/')) return null
  if (isAbsolute(trimmed) && existsSync(trimmed)) return trimmed
  const relative = resolve(dirname(scriptFilePath), trimmed)
  return existsSync(relative) ? relative : null
}

function copyHowtoImage(slug, stepNumber, sourceFile) {
  const ext = extname(sourceFile).toLowerCase() || '.jpg'
  const destDir = join(ROOT, 'public', 'scripts-media', slug)
  mkdirSync(destDir, { recursive: true })
  const destName = `howto-${stepNumber}${ext}`
  copyFileSync(sourceFile, join(destDir, destName))
  return `/scripts-media/${slug}/${destName}`
}

const LOCAL_DISK_IMAGE = /^[A-Za-z]:[\\/]/

function warnLocalHowtoImage(slug, stepNumber, imageSource) {
  if (!imageSource || !LOCAL_DISK_IMAGE.test(String(imageSource).trim())) return
  console.warn(
    `generate-userscripts: ${slug} how-to step ${stepNumber} uses a local disk path (${imageSource}). Use a public /scripts-media/${slug}/howto-${stepNumber}.* URL and keep the file in violent-monkey-scripts/media/${slug}/.`,
  )
}

function syncRepoHowtoMedia(sourceDir, slug) {
  const fromDir = join(sourceDir, 'media', slug)
  if (!existsSync(fromDir)) return
  const destDir = join(ROOT, 'public', 'scripts-media', slug)
  mkdirSync(destDir, { recursive: true })
  for (const name of readdirSync(fromDir)) {
    if (!/^howto-\d+\.(jpe?g|png|webp|gif)$/i.test(name)) continue
    copyFileSync(join(fromDir, name), join(destDir, name))
  }
}

function required() {
  const raw = String(process.env.USERSCRIPTS_REQUIRED || '').trim().toLowerCase()
  return raw === '1' || raw === 'true' || raw === 'yes'
}

async function resolveUserscriptsSourceDir() {
  loadEnv()
  const explicit = process.env.USERSCRIPTS_DIR?.trim()
  if (explicit) {
    return { sourceDir: resolve(explicit), source: 'USERSCRIPTS_DIR' }
  }

  if (shouldFetchUserscriptsFromGithub()) {
    try {
      const fetched = await fetchUserscriptsFromGithub()
      return { sourceDir: fetched.dir, source: fetched.source }
    } catch (err) {
      if (required()) throw err
      const detail = err instanceof Error ? err.message : String(err)
      const local = defaultUserscriptsSourceDir()
      if (existsSync(local) && listUserscriptFiles(local).length) {
        console.warn(`generate-userscripts: GitHub fetch failed (${detail}); using local ${local}`)
        return { sourceDir: local, source: 'local-fallback' }
      }
      console.warn(`generate-userscripts: GitHub fetch failed (${detail}); keeping existing catalog`)
      return { sourceDir: local, source: 'missing' }
    }
  }

  return { sourceDir: defaultUserscriptsSourceDir(), source: 'local' }
}

export async function generateUserscripts() {
  const { sourceDir, source } = await resolveUserscriptsSourceDir()

  if (!existsSync(sourceDir) || source === 'missing') {
    const message = `generate-userscripts: source folder not found: ${sourceDir}`
    if (required()) throw new Error(message)
    if (source === 'missing') return { count: 0, skipped: true, sourceDir }
    console.warn(`${message}; keeping existing catalog`)
    return { count: 0, skipped: true, sourceDir }
  }

  const files = listUserscriptFiles(sourceDir)
  if (!files.length) {
    const message = `generate-userscripts: no .user.js files in ${sourceDir}`
    if (required()) throw new Error(message)
    console.warn(`${message}; keeping existing catalog`)
    return { count: 0, skipped: true, sourceDir }
  }

  mkdirSync(OUT_PUBLIC, { recursive: true })
  const customBySlug = loadCustomData()

  const scripts = files.map((filePath) => {
    const filename = basename(filePath)
    const slug = slugFromFilename(filename)
    const source = readFileSync(filePath, 'utf8')
    const meta = parseUserscriptHeader(source)
    const destName = `${slug}.user.js`
    copyFileSync(filePath, join(OUT_PUBLIC, destName))
    const hosts = [...new Set((meta.matches || []).map(hostLabelFromMatch).filter(Boolean))]
    const custom = customBySlug[slug] && typeof customBySlug[slug] === 'object' ? customBySlug[slug] : {}
    const video = optimizeUserscriptVideo(slug, custom.videoSource)
    const siteHref = originFromMatch((meta.matches || [])[0])
    const host = hosts[0] || ''
    syncRepoHowtoMedia(sourceDir, slug)
    const howto = parseHowToSteps(source).map((step) => {
      warnLocalHowtoImage(slug, step.n, step.imageSource)
      const skipLocalDisk = LOCAL_DISK_IMAGE.test(String(step.imageSource || '').trim())
      const localImage = skipLocalDisk ? null : resolveHowtoImageFile(filePath, step.imageSource)
      const publicImage = step.imageSource?.startsWith('/')
        ? step.imageSource
        : localImage
          ? copyHowtoImage(slug, step.n, localImage)
          : null
      const parts = linkifyHowToText(step.text, { href: siteHref, hostLabel: host })
      return {
        n: step.n,
        text: step.text,
        parts,
        ...(publicImage ? { image: publicImage } : {}),
      }
    })
    return {
      slug,
      name: displayName(custom.name || meta.name, slug),
      description: custom.description || meta.description || '',
      version: meta.version || '',
      author: meta.author || 'codedCitadel',
      matches: meta.matches || [],
      hosts,
      status: custom.status || 'live',
      file: `/scripts/${destName}`,
      downloadUrl: meta.downloadURL || `${SITE_URL}/scripts/${destName}`,
      ...(video ? { video } : {}),
      ...(howto.length ? { howto } : {}),
    }
  })

  scripts.sort((a, b) => a.name.localeCompare(b.name))

  const keep = new Set(scripts.map((script) => `${script.slug}.user.js`))
  for (const name of readdirSync(OUT_PUBLIC)) {
    if (!name.endsWith('.user.js')) continue
    if (keep.has(name)) continue
    unlinkSync(join(OUT_PUBLIC, name))
    console.log(`Removed stale userscript ${name}`)
  }

  const catalog = {
    generatedAt: new Date().toISOString(),
    count: scripts.length,
    scripts,
  }

  writeFileSync(OUT_JSON, `${JSON.stringify(catalog, null, 2)}\n`)
  console.log(`Wrote ${scripts.length} userscript(s) from ${source} (${sourceDir})`)
  return { count: scripts.length, skipped: false, sourceDir, source }
}

try {
  await generateUserscripts()
} catch (err) {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
}
