/**
 * Dev: watch ../violent-monkey-scripts and regenerate public/scripts + userscripts.json.
 */

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultUserscriptsSourceDir } from './lib/userscripts.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const GENERATE_SCRIPT = resolve(__dirname, 'generate-userscripts.mjs')

function isUserscriptFile(file, sourceDir) {
  const normalized = String(file).replace(/\\/g, '/')
  const dir = sourceDir.replace(/\\/g, '/')
  return normalized.startsWith(dir) && normalized.endsWith('.user.js')
}

export default function userscriptsDevPlugin() {
  let debounceTimer = null
  let running = false

  return {
    name: 'userscripts-dev',
    apply: 'serve',

    configureServer(server) {
      const sourceDir = resolve(process.env.USERSCRIPTS_DIR || defaultUserscriptsSourceDir())
      if (!existsSync(sourceDir)) {
        console.warn(`[userscripts-dev] source folder missing (${sourceDir}); skip watch`)
        return
      }

      const regenerate = (reason) => {
        clearTimeout(debounceTimer)
        debounceTimer = setTimeout(() => {
          if (running) return
          running = true
          console.log(`\n[userscripts-dev] ${reason}`)
          const result = spawnSync(process.execPath, [GENERATE_SCRIPT], {
            cwd: ROOT,
            stdio: 'inherit',
            env: { ...process.env, USERSCRIPTS_FROM_GITHUB: '0' },
          })
          running = false
          if (result.status !== 0) {
            console.warn('[userscripts-dev] generate-userscripts failed')
            return
          }
          server.ws.send({ type: 'full-reload', path: '*' })
        }, 250)
      }

      regenerate('syncing on dev server start')
      server.watcher.add(sourceDir)
      server.watcher.on('all', (event, file) => {
        if (!isUserscriptFile(file, sourceDir)) return
        regenerate(`${event} ${file}`)
      })
    },
  }
}
