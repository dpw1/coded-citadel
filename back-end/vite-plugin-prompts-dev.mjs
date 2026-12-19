/**
 * Dev: watch prompts/*.txt and regenerate public/prompts + prompts.json.
 */

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROMPTS_SOURCE_DIR } from './lib/prompts.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const GENERATE_SCRIPT = resolve(__dirname, 'generate-prompts.mjs')

function isPromptFile(file, sourceDir) {
  const normalized = String(file).replace(/\\/g, '/')
  const dir = sourceDir.replace(/\\/g, '/')
  return normalized.startsWith(dir) && normalized.toLowerCase().endsWith('.txt')
}

export default function promptsDevPlugin() {
  let debounceTimer = null
  let running = false

  return {
    name: 'prompts-dev',
    apply: 'serve',

    configureServer(server) {
      const sourceDir = PROMPTS_SOURCE_DIR
      if (!existsSync(sourceDir)) {
        console.warn(`[prompts-dev] source folder missing (${sourceDir}); skip watch`)
        return
      }

      const regenerate = (reason) => {
        clearTimeout(debounceTimer)
        debounceTimer = setTimeout(() => {
          if (running) return
          running = true
          console.log(`\n[prompts-dev] ${reason}`)
          const result = spawnSync(process.execPath, [GENERATE_SCRIPT], {
            cwd: ROOT,
            stdio: 'inherit',
            env: { ...process.env },
          })
          running = false
          if (result.status !== 0) {
            console.warn('[prompts-dev] generate-prompts failed')
            return
          }
          server.ws.send({ type: 'full-reload', path: '*' })
        }, 250)
      }

      regenerate('syncing on dev server start')
      server.watcher.add(sourceDir)
      server.watcher.on('all', (event, file) => {
        if (!isPromptFile(file, sourceDir)) return
        regenerate(`${event} ${file}`)
      })
    },
  }
}
