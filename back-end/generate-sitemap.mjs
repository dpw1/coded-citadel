/**
 * Generates public/sitemap.xml from src/data/apps.json for GitHub Pages.
 * Run: npm run generate-sitemap  (from repo root)
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadDavinciPlugins } from './lib/davinci-plugins.mjs'
import { loadUserscriptCatalog, SCRIPTS_BASE_PATH } from './lib/userscripts.mjs'
import { loadPromptCatalog, PROMPTS_BASE_PATH } from './lib/prompts.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const APPS_FILE = resolve(ROOT, 'src', 'data', 'apps.json')
const BLOG_FILE = resolve(ROOT, 'src', 'data', 'blog.json')
const GUIDES_FILE = resolve(ROOT, 'src', 'data', 'guides.json')
const OUT_FILE = resolve(ROOT, 'public', 'sitemap.xml')
const SITE_URL = (process.env.SITE_URL || 'https://codedcitadel.com').replace(/\/$/, '')
const PLUGINS_BASE_PATH = '/davinci-resolve-plugins'
/** Keep in sync with src/utils/blog.js BLOG_INDEX_PAGE_SIZE */
const BLOG_INDEX_PAGE_SIZE = 20

/** Keep in sync with src/utils/privacyPolicies.js */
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
  'dex',
  'bluesky-hide-repost',
  'youtube-comments',
  'youtube-comments-exporter',
  'youtube-captions-downloader',
  'steam-price-tracker',
  'threads-poster',
]

/** Keep in sync with src/utils/termsOfService.js */
const TERMS_OF_SERVICE_SLUGS = ['save-to-drive-chrome-extension']

function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function urlEntry(loc, { changefreq, priority, lastmod } = {}) {
  const lines = [
    '  <url>',
    `    <loc>${escapeXml(loc)}</loc>`,
  ]
  if (lastmod) lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`)
  if (changefreq) lines.push(`    <changefreq>${changefreq}</changefreq>`)
  if (priority != null) lines.push(`    <priority>${priority}</priority>`)
  lines.push('  </url>')
  return lines.join('\n')
}

function loadBlogPosts() {
  try {
    const { posts } = JSON.parse(readFileSync(BLOG_FILE, 'utf8'))
    return posts ?? []
  } catch {
    return []
  }
}

function loadGuideSlugs() {
  try {
    const { guides } = JSON.parse(readFileSync(GUIDES_FILE, 'utf8'))
    return (guides ?? []).map((guide) => guide.url).filter(Boolean)
  } catch {
    return []
  }
}

function main() {
  const { updatedAt, apps } = JSON.parse(readFileSync(APPS_FILE, 'utf8'))
  const blogPosts = loadBlogPosts()
  const guideSlugs = loadGuideSlugs()
  const defaultLastmod = updatedAt || new Date().toISOString().slice(0, 10)

  const entries = [
    urlEntry(`${SITE_URL}/`, {
      changefreq: 'weekly',
      priority: '1.0',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}/apps`, {
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}${PLUGINS_BASE_PATH}`, {
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}/live-stats`, {
      changefreq: 'daily',
      priority: '0.85',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}/profit`, {
      changefreq: 'weekly',
      priority: '0.85',
      lastmod: defaultLastmod,
    }),
    ...(apps || [])
      .map((app) =>
      urlEntry(`${SITE_URL}/apps/${app.slug}`, {
        lastmod: app.lastUpdated || defaultLastmod,
        changefreq: 'monthly',
        priority: '0.9',
      })
    ),
    ...loadDavinciPlugins()
      .filter((plugin) => (plugin.status || 'live') === 'live')
      .map((plugin) =>
        urlEntry(`${SITE_URL}${PLUGINS_BASE_PATH}/${plugin.slug}`, {
          lastmod: plugin.lastUpdated || defaultLastmod,
          changefreq: 'monthly',
          priority: '0.9',
        }),
      ),
    urlEntry(`${SITE_URL}/privacy-policies`, {
      lastmod: defaultLastmod,
      changefreq: 'yearly',
      priority: '0.55',
    }),
    ...PRIVACY_POLICY_SLUGS.map((slug) =>
      urlEntry(`${SITE_URL}/privacy-policy/${slug}`, {
        lastmod: defaultLastmod,
        changefreq: 'yearly',
        priority: '0.5',
      })
    ),
    ...TERMS_OF_SERVICE_SLUGS.map((slug) =>
      urlEntry(`${SITE_URL}/terms-of-service/${slug}`, {
        lastmod: defaultLastmod,
        changefreq: 'yearly',
        priority: '0.5',
      })
    ),
    urlEntry(`${SITE_URL}/work`, {
      changefreq: 'monthly',
      priority: '0.85',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}/contact`, {
      changefreq: 'monthly',
      priority: '0.7',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}/affiliate`, {
      changefreq: 'monthly',
      priority: '0.7',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}/links`, {
      changefreq: 'monthly',
      priority: '0.75',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}/image-search`, {
      changefreq: 'monthly',
      priority: '0.85',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}/tools`, {
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}/tools/steam-price-tracker`, {
      changefreq: 'weekly',
      priority: '0.85',
      lastmod: defaultLastmod,
    }),
    urlEntry(`${SITE_URL}${SCRIPTS_BASE_PATH}`, {
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: defaultLastmod,
    }),
    ...loadUserscriptCatalog()
      .filter((script) => (script.status || 'live') === 'live')
      .map((script) =>
        urlEntry(`${SITE_URL}${SCRIPTS_BASE_PATH}/${script.slug}`, {
          changefreq: 'monthly',
          priority: '0.85',
          lastmod: defaultLastmod,
        }),
      ),
    urlEntry(`${SITE_URL}${PROMPTS_BASE_PATH}`, {
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: defaultLastmod,
    }),
    ...loadPromptCatalog()
      .filter((prompt) => (prompt.status || 'live') === 'live')
      .map((prompt) =>
        urlEntry(`${SITE_URL}${PROMPTS_BASE_PATH}/${prompt.slug}`, {
          changefreq: 'monthly',
          priority: '0.85',
          lastmod: defaultLastmod,
        }),
      ),
    urlEntry(`${SITE_URL}/guides`, {
      changefreq: 'weekly',
      priority: '0.75',
      lastmod: defaultLastmod,
    }),
    ...guideSlugs.map((slug) =>
      urlEntry(`${SITE_URL}/guides/${slug}`, {
        changefreq: 'weekly',
        priority: '0.7',
        lastmod: defaultLastmod,
      }),
    ),
    urlEntry(`${SITE_URL}/blog`, {
      changefreq: 'weekly',
      priority: '0.8',
      lastmod: blogPosts[0]?.date || defaultLastmod,
    }),
    ...(blogPosts.length > BLOG_INDEX_PAGE_SIZE
      ? Array.from(
          { length: Math.ceil(blogPosts.length / BLOG_INDEX_PAGE_SIZE) - 1 },
          (_, i) => {
            const page = i + 2
            const start = (page - 1) * BLOG_INDEX_PAGE_SIZE
            const pagePosts = blogPosts.slice(start, start + BLOG_INDEX_PAGE_SIZE)
            const lastmod = pagePosts[0]?.date || blogPosts[0]?.date || defaultLastmod
            return urlEntry(`${SITE_URL}/blog/page/${page}`, {
              changefreq: 'weekly',
              priority: '0.75',
              lastmod,
            })
          },
        )
      : []),
    ...blogPosts.map((post) =>
      urlEntry(`${SITE_URL}/blog/${post.slug}`, {
        lastmod: post.date || defaultLastmod,
        changefreq: 'weekly',
        priority: '0.8',
      })
    ),
  ]

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`

  writeFileSync(OUT_FILE, xml, 'utf8')
  console.log(`Wrote sitemap with ${entries.length} URLs to ${OUT_FILE}`)
}

main()
