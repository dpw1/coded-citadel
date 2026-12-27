import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import prerender from '@prerenderer/rollup-plugin'
import portfolioAnalyticsDevPlugin from './back-end/vite-plugin-portfolio-analytics-dev.mjs'
import liveStatsApiPlugin from './back-end/vite-plugin-live-stats-api.mjs'
import userscriptsDevPlugin from './back-end/vite-plugin-userscripts-dev.mjs'
import promptsDevPlugin from './back-end/vite-plugin-prompts-dev.mjs'
import { getLiveDavinciPluginSlugs } from './back-end/lib/davinci-plugins.mjs'
import { getLiveUserscriptSlugs } from './back-end/lib/userscripts.mjs'
import { getLivePromptSlugs } from './back-end/lib/prompts.mjs'
import { fetchWishlistItems } from './back-end/lib/spt-wishlist-proxy.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))

const PRIVACY_POLICY_SLUGS = [
  'ai-bookmark',
  'claude-deep-search',
  'claude-limit-monitor',
  'gmail-to-pdf-extension',
  'instagram-comment-exporter',
  'instagram-dm-exporter',
  'save-to-drive-chrome-extension',
  'youtube-keyword',
  'youtube-ai-summary',
  'yt-filter-pro',
  'youtube-filter-pro',
  'dex',
  'bluesky-hide-repost',
  'youtube-captions-downloader',
  'steam-price-tracker',
  'threads-poster',
]

const TERMS_OF_SERVICE_SLUGS = ['save-to-drive-chrome-extension', 'youtube-filter-pro']

function getPrerenderRoutes() {
  const { apps } = JSON.parse(
    readFileSync(join(__dirname, 'src', 'data', 'apps.json'), 'utf8'),
  )
  let blogPosts = []
  try {
    const blog = JSON.parse(
      readFileSync(join(__dirname, 'src', 'data', 'blog.json'), 'utf8'),
    )
    blogPosts = blog.posts ?? []
  } catch {
    blogPosts = []
  }

  const pluginSlugs = getLiveDavinciPluginSlugs()
  const scriptSlugs = getLiveUserscriptSlugs()
  const promptSlugs = getLivePromptSlugs()

  let guideSlugs = []
  try {
    const guides = JSON.parse(
      readFileSync(join(__dirname, 'src', 'data', 'guides.json'), 'utf8'),
    )
    guideSlugs = (guides.guides ?? []).map((guide) => guide.url)
  } catch {
    guideSlugs = []
  }

  return [
    '/',
    '/apps',
    '/davinci-resolve-plugins',
    '/blog',
    '/live-stats',
    '/profit',
    '/thank-you',
    '/uninstall',
    '/work',
    '/contact',
    '/privacy-policies',
    '/links',
    '/guides',
    '/image-search',
    '/tools',
    '/tools/steam-price-tracker',
    '/tools/steam-price-tracker/thanks',
    '/tools/steam-price-tracker/license',
    '/privacy-policy/steam-price-tracker',
    '/scripts',
    '/prompts',
    ...(apps || []).map((app) => `/apps/${app.slug}`),
    ...pluginSlugs.map((slug) => `/davinci-resolve-plugins/${slug}`),
    ...scriptSlugs.map((slug) => `/scripts/${slug}`),
    ...promptSlugs.map((slug) => `/prompts/${slug}`),
    ...PRIVACY_POLICY_SLUGS.map((slug) => `/privacy-policy/${slug}`),
    ...TERMS_OF_SERVICE_SLUGS.map((slug) => `/terms-of-service/${slug}`),
    ...guideSlugs.map((slug) => `/guides/${slug}`),
    ...blogPosts.map((post) => `/blog/${post.slug}`),
  ]
}

/**
 * public/scripts/*.user.js shadows /scripts/* in Vite's static middleware,
 * so /scripts/my-slug 404s instead of the SPA. Rewrite extensionless slugs to index.html.
 */
function steamPriceTrackerSearchProxyPlugin() {
  const handle = async (req, res, next) => {
    const raw = req.url || ''
    const pathOnly = raw.split('?')[0] || ''
    if (pathOnly !== '/__spt/search' && pathOnly !== '/__spt/wishlist') {
      next()
      return
    }
    try {
      const url = new URL(raw, 'http://localhost')
      const q = url.searchParams.get('q') || ''
      const cc = url.searchParams.get('cc') || 'US'
      if (pathOnly === '/__spt/wishlist') {
        try {
          const items = await fetchWishlistItems(q, cc)
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ items }))
        } catch (err) {
          res.statusCode = 400
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ items: [], error: err.message || 'Could not load that wishlist.' }))
        }
        return
      }
      const steam = await fetch(
        `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&cc=${encodeURIComponent(cc)}&l=en`,
        { headers: { Accept: 'application/json' } },
      )
      const body = await steam.text()
      res.statusCode = steam.ok ? 200 : steam.status
      res.setHeader('Content-Type', 'application/json')
      res.end(body)
    } catch {
      res.statusCode = 502
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ items: [] }))
    }
  }
  return {
    name: 'steam-price-tracker-search-proxy',
    configureServer(server) {
      return () => {
        server.middlewares.stack.unshift({ route: '', handle })
      }
    },
  }
}

function scriptsHtmlFallbackPlugin() {
  const rewrite = (req, _res, next) => {
    const raw = req.url || ''
    const pathOnly = raw.split('?')[0] || ''
    if (/^\/(?:scripts|prompts)\/[A-Za-z0-9_-]+\/?$/.test(pathOnly)) {
      req.url = `/index.html${raw.includes('?') ? raw.slice(raw.indexOf('?')) : ''}`
    }
    next()
  }
  return {
    name: 'scripts-html-fallback',
    configureServer(server) {
      return () => {
        server.middlewares.stack.unshift({ route: '', handle: rewrite })
      }
    },
    configurePreviewServer(server) {
      return () => {
        server.middlewares.stack.unshift({ route: '', handle: rewrite })
      }
    },
  }
}

/** GitHub Pages SPA fallback — must run after prerender (closeBundle is reverse plugin order). */
function copyIndexTo404Plugin() {
  return {
    name: 'copy-index-to-404',
    closeBundle() {
      const indexPath = join(__dirname, 'dist', 'index.html')
      const notFoundPath = join(__dirname, 'dist', '404.html')
      if (!existsSync(indexPath)) {
        throw new Error(
          `copy-index-to-404: missing ${indexPath}. Ensure prerender finished and wrote the home route.`,
        )
      }
      copyFileSync(indexPath, notFoundPath)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const supabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').replace(/\/$/, '')
  const supabaseKey = (
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env.SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY ||
    ''
  ).trim()

  const define = {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(supabaseKey),
  }

  return {
  define,
  plugins: [
    scriptsHtmlFallbackPlugin(),
    steamPriceTrackerSearchProxyPlugin(),
    react(),
    copyIndexTo404Plugin(),
    portfolioAnalyticsDevPlugin(),
    liveStatsApiPlugin(),
    userscriptsDevPlugin(),
    promptsDevPlugin(),
    prerender({
      routes: getPrerenderRoutes(),
      renderer: '@prerenderer/renderer-puppeteer',
      rendererOptions: {
        // Default 0 = unlimited parallel tabs; ~120 routes can exhaust RAM and kill Chromium on Windows.
        maxConcurrentRoutes: 4,
        inject: true,
        renderAfterTime: 2000,
        headless: true,
        args: ['--disable-dev-shm-usage', '--disable-gpu'],
      },
    }),
  ],
  base: '/',
  }
})
