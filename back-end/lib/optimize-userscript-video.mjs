/**
 * Encode a userscript preview into a tiny looping MP4 + WebM + poster.
 * Max width 720, 18 fps, no audio. Skips encode when the source stamp is unchanged.
 */

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..', '..')
const MEDIA_DIR = join(ROOT, 'public', 'scripts-media')

const MAX_WIDTH = 720
const FPS = 18

function ffmpegBin() {
  return process.env.FFMPEG_PATH || 'ffmpeg'
}

function sourceStamp(filePath) {
  const stat = statSync(filePath)
  return `${stat.size}:${Math.round(stat.mtimeMs)}`
}

function runFfmpeg(args) {
  const result = spawnSync(ffmpegBin(), ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: 'inherit',
  })
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed (${result.status ?? 'spawn'}) for ${args.join(' ')}`)
  }
}

export function optimizeUserscriptVideo(slug, sourcePath) {
  if (!slug || !sourcePath) return null
  if (!existsSync(sourcePath)) {
    console.warn(`optimize-userscript-video: missing source for ${slug}: ${sourcePath}`)
    return null
  }

  const outDir = join(MEDIA_DIR, slug)
  mkdirSync(outDir, { recursive: true })

  const stampPath = join(outDir, '.source-stamp')
  const stamp = sourceStamp(sourcePath)
  const mp4Name = 'preview.mp4'
  const webmName = 'preview.webm'
  const posterName = 'poster.jpg'
  const mp4Path = join(outDir, mp4Name)
  const webmPath = join(outDir, webmName)
  const posterPath = join(outDir, posterName)

  const stampOk = existsSync(stampPath) && readFileSync(stampPath, 'utf8').trim() === stamp
  const outputsOk = existsSync(mp4Path) && existsSync(webmPath) && existsSync(posterPath)

  if (!(stampOk && outputsOk)) {
    const scale = `scale='min(${MAX_WIDTH},iw)':-2`

    runFfmpeg([
      '-i',
      sourcePath,
      '-an',
      '-vf',
      scale,
      '-r',
      String(FPS),
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '30',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-profile:v',
      'baseline',
      '-level',
      '3.1',
      mp4Path,
    ])

    runFfmpeg([
      '-i',
      sourcePath,
      '-an',
      '-vf',
      scale,
      '-r',
      String(FPS),
      '-c:v',
      'libvpx-vp9',
      '-b:v',
      '0',
      '-crf',
      '38',
      '-deadline',
      'good',
      '-cpu-used',
      '4',
      '-row-mt',
      '1',
      webmPath,
    ])

    runFfmpeg([
      '-ss',
      '0.4',
      '-i',
      sourcePath,
      '-frames:v',
      '1',
      '-vf',
      scale,
      '-q:v',
      '6',
      posterPath,
    ])

    writeFileSync(stampPath, `${stamp}\n`)
    console.log(`Optimized preview video for ${slug}`)
  }

  const mp4Bytes = existsSync(mp4Path) ? statSync(mp4Path).size : 0
  const webmBytes = existsSync(webmPath) ? statSync(webmPath).size : 0
  const keepWebm = webmBytes > 0 && webmBytes < mp4Bytes
  if (existsSync(webmPath) && !keepWebm) {
    try {
      unlinkSync(webmPath)
    } catch (err) {
      if (err?.code !== 'EBUSY' && err?.code !== 'EPERM') throw err
      console.warn(`optimize-userscript-video: could not remove unused webm for ${slug} (${err.code})`)
    }
  }

  return {
    mp4: `/scripts-media/${slug}/${mp4Name}`,
    ...(keepWebm ? { webm: `/scripts-media/${slug}/${webmName}` } : {}),
    poster: `/scripts-media/${slug}/${posterName}`,
  }
}
