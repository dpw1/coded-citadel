/**
 * Shallow-clone / refresh violent-monkey-scripts from GitHub into a local cache.
 * Repo is private — uses GITHUB_TOKEN when set, otherwise git credential helper.
 */

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from './load-env.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..', '..')

export const USERSCRIPTS_GITHUB_OWNER = 'dpw1'
export const USERSCRIPTS_GITHUB_REPO = 'violent-monkey-scripts'
export const USERSCRIPTS_GITHUB_BRANCH = 'main'

export function userscriptsGithubCacheDir() {
  return join(ROOT, '.cache', 'violent-monkey-scripts')
}

function envFlagFalse(name) {
  const raw = String(process.env[name] || '').trim().toLowerCase()
  return raw === '0' || raw === 'false' || raw === 'no' || raw === 'off'
}

export function shouldFetchUserscriptsFromGithub() {
  if (process.env.USERSCRIPTS_DIR?.trim()) return false
  return !envFlagFalse('USERSCRIPTS_FROM_GITHUB')
}

function githubHttpsUrl(token) {
  const owner = process.env.USERSCRIPTS_GITHUB_OWNER?.trim() || USERSCRIPTS_GITHUB_OWNER
  const repo = process.env.USERSCRIPTS_GITHUB_REPO?.trim() || USERSCRIPTS_GITHUB_REPO
  if (token) {
    return `https://x-access-token:${token}@github.com/${owner}/${repo}.git`
  }
  return `https://github.com/${owner}/${repo}.git`
}

function git(args, { cwd, extraEnv = {} } = {}) {
  return spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GIT_ASKPASS: process.env.GIT_ASKPASS || '',
      ...extraEnv,
    },
  })
}

function gitOk(result, label) {
  if (result.status === 0) return true
  const err = (result.stderr || result.stdout || result.error?.message || '').trim()
  const safe = err.replace(/x-access-token:[^@\s]+@/g, 'x-access-token:***@')
  throw new Error(`${label}: ${safe.slice(0, 400) || `exit ${result.status}`}`)
}

/**
 * @returns {Promise<{ dir: string, source: 'github' }>}
 */
export async function fetchUserscriptsFromGithub() {
  loadEnv()
  const branch = process.env.USERSCRIPTS_GITHUB_BRANCH?.trim() || USERSCRIPTS_GITHUB_BRANCH
  const cacheDir = userscriptsGithubCacheDir()
  const token = process.env.GITHUB_TOKEN?.trim() || ''
  const url = githubHttpsUrl(token)
  mkdirSync(dirname(cacheDir), { recursive: true })

  const gitDir = join(cacheDir, '.git')
  if (existsSync(gitDir)) {
    gitOk(git(['remote', 'set-url', 'origin', url], { cwd: cacheDir }), 'git remote set-url')
    gitOk(
      git(['fetch', '--depth', '1', 'origin', branch], { cwd: cacheDir }),
      'git fetch violent-monkey-scripts',
    )
    gitOk(
      git(['checkout', '-B', branch, `origin/${branch}`], { cwd: cacheDir }),
      'git checkout violent-monkey-scripts',
    )
    gitOk(git(['reset', '--hard', `origin/${branch}`], { cwd: cacheDir }), 'git reset violent-monkey-scripts')
    gitOk(git(['clean', '-fd'], { cwd: cacheDir }), 'git clean violent-monkey-scripts')
    gitOk(git(['remote', 'set-url', 'origin', githubHttpsUrl('')], { cwd: cacheDir }), 'git remote strip token')
    console.log(`generate-userscripts: refreshed GitHub cache at ${cacheDir} (${branch})`)
    return { dir: cacheDir, source: 'github' }
  }

  if (existsSync(cacheDir)) {
    rmSync(cacheDir, { recursive: true, force: true })
  }

  gitOk(
    git(['clone', '--depth', '1', '--branch', branch, url, cacheDir], { cwd: ROOT }),
    'git clone violent-monkey-scripts',
  )
  gitOk(git(['remote', 'set-url', 'origin', githubHttpsUrl('')], { cwd: cacheDir }), 'git remote strip token')
  console.log(`generate-userscripts: cloned GitHub repo into ${cacheDir} (${branch})`)
  return { dir: cacheDir, source: 'github' }
}
