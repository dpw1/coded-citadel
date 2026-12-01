/**
 * Fail the build if the local violent-monkey-scripts checkout has work
 * that is not committed or not pushed to GitHub (origin).
 *
 * npm run build runs this before generate-userscripts so GitHub `main`
 * matches the sibling folder. Skip with USERSCRIPTS_GIT_CHECK=0.
 */

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultUserscriptsSourceDir } from './userscripts.mjs'

const thisFile = fileURLToPath(import.meta.url)

function envFlagFalse(name) {
  const raw = String(process.env[name] || '').trim().toLowerCase()
  return raw === '0' || raw === 'false' || raw === 'no' || raw === 'off'
}

function git(repoDir, args) {
  return spawnSync('git', ['-C', repoDir, ...args], {
    encoding: 'utf8',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })
}

function gitOut(repoDir, args) {
  const result = git(repoDir, args)
  if (result.status !== 0) {
    const err = (result.stderr || result.stdout || result.error?.message || '').trim()
    throw new Error(err.slice(0, 400) || `git ${args.join(' ')} failed`)
  }
  return (result.stdout || '').trim()
}

export function shouldCheckUserscriptsGit() {
  return !envFlagFalse('USERSCRIPTS_GIT_CHECK')
}

/**
 * @returns {{ ok: true, repoDir: string } | { ok: false, skipped: true, reason: string }}
 * @throws {Error} when local scripts need a GitHub push
 */
export function assertUserscriptsPushedToGithub() {
  const repoDir = resolve(process.env.USERSCRIPTS_DIR?.trim() || defaultUserscriptsSourceDir())

  if (!existsSync(repoDir)) {
    return { ok: false, skipped: true, reason: `folder missing: ${repoDir}` }
  }
  if (!existsSync(join(repoDir, '.git'))) {
    return { ok: false, skipped: true, reason: `not a git repo: ${repoDir}` }
  }

  const dirty = gitOut(repoDir, ['status', '--porcelain'])
  if (dirty) {
    throw new Error(
      [
        'violent-monkey-scripts has uncommitted changes (must push to GitHub before build):',
        repoDir,
        dirty,
        '',
        'Fix:',
        `  cd "${repoDir}"`,
        '  git add -A',
        '  git commit -m "your message"',
        '  git push origin main',
      ].join('\n'),
    )
  }

  const upstream = git(repoDir, ['rev-parse', '--abbrev-ref', '@{upstream}'])
  if (upstream.status !== 0) {
    throw new Error(
      [
        'violent-monkey-scripts has no upstream branch. Set origin and push:',
        `  cd "${repoDir}"`,
        '  git push -u origin main',
      ].join('\n'),
    )
  }

  const aheadCount = Number.parseInt(gitOut(repoDir, ['rev-list', '--count', '@{upstream}..HEAD']), 10) || 0
  if (aheadCount > 0) {
    throw new Error(
      [
        `violent-monkey-scripts has ${aheadCount} commit(s) not pushed to GitHub.`,
        repoDir,
        '',
        'Fix:',
        `  cd "${repoDir}"`,
        '  git push origin main',
      ].join('\n'),
    )
  }

  console.log(`check-userscripts-git: ${repoDir} is clean and pushed`)
  return { ok: true, repoDir }
}

function isCli() {
  const invoked = process.argv[1]
  if (!invoked) return false
  return resolve(invoked) === resolve(thisFile)
}

if (isCli()) {
  if (!shouldCheckUserscriptsGit()) {
    console.log('check-userscripts-git: skipped (USERSCRIPTS_GIT_CHECK=0)')
    process.exit(0)
  }
  try {
    const result = assertUserscriptsPushedToGithub()
    if (result.skipped) {
      console.warn(`check-userscripts-git: skipped (${result.reason})`)
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  }
}
