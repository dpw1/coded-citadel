/**
 * Copy prompt bodies into public/prompts and write src/data/prompts.json.
 * Source of truth: prompts/*.txt in this repo.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  listPromptFiles,
  parsePromptFile,
  PROMPTS_SOURCE_DIR,
  slugFromPromptFilename,
} from './lib/prompts.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const OUT_PUBLIC = join(ROOT, 'public', 'prompts')
const OUT_JSON = join(ROOT, 'src', 'data', 'prompts.json')
const SITE_URL = (process.env.SITE_URL || 'https://codedcitadel.com').replace(/\/$/, '')

function clearGeneratedTxt(dir) {
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    if (name.toLowerCase().endsWith('.txt')) unlinkSync(join(dir, name))
  }
}

function main() {
  mkdirSync(OUT_PUBLIC, { recursive: true })
  mkdirSync(dirname(OUT_JSON), { recursive: true })
  clearGeneratedTxt(OUT_PUBLIC)

  if (!existsSync(PROMPTS_SOURCE_DIR)) {
    throw new Error(`generate-prompts: source folder not found: ${PROMPTS_SOURCE_DIR}`)
  }

  const files = listPromptFiles()
  if (files.length === 0) {
    throw new Error(`generate-prompts: no .txt files in ${PROMPTS_SOURCE_DIR}`)
  }

  const prompts = files.map((filePath) => {
    const slug = slugFromPromptFilename(filePath)
    const parsed = parsePromptFile(readFileSync(filePath, 'utf8'))
    const title = parsed.title || slug
    writeFileSync(join(OUT_PUBLIC, `${slug}.txt`), parsed.body, 'utf8')
    return {
      slug,
      title,
      subtitle: parsed.subtitle,
      youtube: parsed.youtube,
      status: 'live',
      file: `/prompts/${slug}.txt`,
      downloadUrl: `${SITE_URL}/prompts/${slug}.txt`,
      sourceFile: basename(filePath),
    }
  })

  prompts.sort((a, b) => a.title.localeCompare(b.title))

  const catalog = {
    generatedAt: new Date().toISOString(),
    prompts,
  }
  writeFileSync(OUT_JSON, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
  console.log(`generate-prompts: ${prompts.length} prompt(s) -> ${OUT_JSON}`)
}

main()
