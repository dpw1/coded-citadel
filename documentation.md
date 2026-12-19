# Coded Citadel landing page - agent guide

**Read this file first** when working in this repo. It maps how the site is built and where content lives.

Live site: **https://codedcitadel.com** (GitHub Pages; `CNAME` in repo root).

---

## Copy punctuation

Do **not** use the em dash (Unicode U+2014) in user-facing copy, meta titles, comments you add for users, or edits to this guide. Use an ASCII hyphen (`-`) instead, with spaces when it separates clauses. Example: `We’ll email you when the price you chose - or goes lower.` The same rule applies to placeholders (use `-` for empty table cells). Blog and marketing voice still follow **`back-end/writing-style.md`**, but the em dash is never allowed anywhere in this repo.

---

## Stack

| Layer | Tech |
|--------|------|
| UI | React 18 + Vite; icons on `/guides` social row use **`@tabler/icons-react`** |
| Routing | `react-router-dom` (`src/App.jsx`) |
| Data | JSON under `src/data/` (generated + hand-edited) |
| Backend-ish | Node scripts in `back-end/` (build time, not a runtime server) |
| Admin | Static `admin/` (extension ops dashboards; separate from public SPA) |

Dev: `npm run dev` · Production build: `npm run build` (see **Build pipeline** below - **no** blog manifest regen). Blog pipeline scripts remain for manual use (`generate-blog-manifest`, `import-blog-screenshots`, `apply-blog-views`).

---

## Public routes (main app)

Defined in `src/App.jsx`:

| Path | Page | Notes |
|------|------|--------|
| `/` | Home | New layout: hero + extension showcase + tools (`src/pages/HomePage.jsx`, `src/components/home/`) |
| `/apps` | Apps grid | All Chrome extensions |
| `/apps/:slug` | Extension landing | Copy from `src/data/apps.json` |
| `/blog` | Blog index | Posts from `src/data/blog.json` |
| `/blog/:slug` | Blog post | Body HTML in `public/blog-content/{slug}.html` |
| `/live-stats` | Public stats | Portfolio / install analytics |
| `/profit` | Profit page | Build-in-public numbers |
| `/work` | Hire / portfolio | Client work |
| `/tools` | Web tools index | `ToolsIndexPage.jsx` |
| `/tools/steam-price-tracker` | Steam price alerts | SaaS UI → Cloudflare Worker API (see **Steam Price Tracker** below) |
| `/tools/steam-price-tracker/alerts` | Manage alerts | Email magic link + `localStorage` manage token / email |
| `/tools/steam-price-tracker/license` | My license | Stored `SPT-…` key, redeem, buy Plus/Pro when none on this browser |
| `/tools/steam-price-tracker/thanks` | Post-checkout | Shows license key after Stripe; links back to tracker |
| `/tools/steam-price-tracker/confirmed` | Post–confirm email | Redirect target from Worker `/v1/confirm` |
| `/my-alerts` | Redirect | → `/tools/steam-price-tracker/alerts` |
| `/contact`, `/affiliate`, `/links`, `/guides`, `/image-search` | Marketing | See **Link-in-bio** and **Image search** below |
| `/thank-you`, `/uninstall`, `/success` | Extension flows | Query params for app feedback / Stripe |
| `/privacy-policies` | Legal index | List of extension privacy policies (`PrivacyPoliciesIndexPage`) |
| `/privacy-policy/:slug`, `/terms-of-service/:slug` | Legal | Per-app content in `src/content/` |
| `/davinci-resolve-plugins`, `/davinci-resolve-plugins/:slug` | DaVinci plugins | Separate product line |
| `/scripts`, `/scripts/:slug` | Userscripts | Catalog + detail; raw files at `/scripts/{slug}.user.js` |
| `/prompts`, `/prompts/:slug` | AI prompts | Catalog + detail; raw files at `/prompts/{slug}.txt` |
| `/YFP`, `/yfp`, etc. | Short links | External URLs in `redirects.json` |

---

## Content you edit vs generated

| What | Source of truth | Generated into |
|------|-----------------|----------------|
| **Blog posts** | `blogs/*.md` (YAML frontmatter + Markdown) | `src/data/blog.json`, `public/blog-content/*.html` via **`npm run generate-blog-manifest`** (manual - not run on `dev` or `build`) |
| **Blog images** | Often imported from `blogs/` paths | `public/blog-images/` (`import-blog-screenshots`) |
| **Extension catalog** | Chrome Web Store scrape + overrides | `src/data/apps.json` (`extract-chrome-apps`, `sync-apps-custom-data`) |
| **Public extension API + homepage catalog** | `apps.json` + `apps-custom-data.json` + `blog.json` | `src/data/all-extensions.json` and `public/all-extensions.json` via **`npm run generate-all-extensions`** (runs on full `build`) |
| **Sitemap** | Routes + blog slugs + guide slugs | `public/sitemap.xml` (`generate-sitemap`); prerender list in `vite.config.js` |
| **YouTube embeds** | Channel fetch | `src/data/youtube-videos.json` |
| **Analytics snapshots** | CWS scrape + manual GA fetch | `src/data/ga-db.json`, `website-analytics.json`, `portfolio-analytics.json`, etc. **Website GA is not refreshed on `npm run build`** - use `npm run fetch-website-analytics` when needed. |
| **Blog redirects** | `blog-redirects.json` | Merged in blog manifest |
| **Site short links** | `redirects.json` | External redirects in `src/App.jsx` via `StoreRedirectPage` |
| **Reel guides hub** | `src/data/guides.json` | `/guides` + `/guides/:slug` - see **Link-in-bio pages** below |
| **Homepage web tools** | `src/data/home-tools.json` | Tools block on `/` (`#tools`) - `path` is an in-app route (e.g. `/image-search`) |
| **Userscripts** | GitHub [dpw1/violent-monkey-scripts](https://github.com/dpw1/violent-monkey-scripts) `main` (private; clone into `.cache/`; local sibling for `npm run dev`) - see **`../violent-monkey-scripts/documentation.md`** | `src/data/userscripts.json` + `public/scripts/*.user.js` via **`npm run generate-userscripts`** (runs on full `build`) |
| **Prompts** | `prompts/{slug}.txt` (title/subtitle frontmatter, `|||`, then body) | `src/data/prompts.json` + `public/prompts/*.txt` via **`npm run generate-prompts`** (runs on full `build`) |
| **Home “Most popular”** | `src/constants/featuredExtensionSlugs.js` | First **`HOME_MOST_POPULAR_LIMIT`** (3) curated slugs for `#ext`; full slug list kept for `/links` alignment |
| **Home extension filters** | `shared/home-extension-catalog.mjs` | Category pills, counts, `homeCategory`; mirrored in `homeExtensionFilters.js` |

After changing **`blogs/*.md`**, run **`npm run generate-blog-manifest`** (and **`npm run apply-blog-views`** if you refresh GA view counts). These steps are **not** hooked to `npm run dev` or `npm run build`.

After changing **`src/data/guides.json`**, run **`npm run generate-sitemap`** (or full `build`).

### Build pipeline (`npm run build`)

Order matters. From `package.json`:

1. **`prebuild`** → `generate-portfolio-analytics` (`/live-stats`, admin charts)
2. Chrome apps extract/sync, quick-start, portfolio stats, home meta
3. **`fetch-youtube`**
4. **`fetch-live-stats`** → **`fetch-extension-changelogs` only** (GitHub commit history per extension). Does **not** call `fetch-website-analytics`.
5. **`check-userscripts-git`** → fail if local `../violent-monkey-scripts` has uncommitted or unpushed work · **`generate-userscripts`** → GitHub `dpw1/violent-monkey-scripts` (`main`) into `.cache/`, then copy to `public/scripts/`
6. **`generate-prompts`** → `prompts/*.txt` into `public/prompts/` + `src/data/prompts.json`
7. **`generate-sitemap`**, **`generate-all-extensions`**, **`vite build`**

Manual / optional: `fetch-website-analytics`, `fetch-website-analytics:force`, `fetch-extension-changelogs:force`, blog manifest, `sync-home-instagram-reels`.

**Extension catalog note:** `extract-chrome-apps` may pull **pt-BR** taglines into `apps.json`. Public UI must stay **English** - use `appTagline()` / `appCardSummary()` and `appFilterLabel()` from `src/utils/apps.js` (see **Homepage** below), not raw `app.tagline` in React.

---

## Homepage (`/`)

Wrapped in **`.CC__home`** (`src/pages/HomePage.css`). Design tokens and primitives: **`src/styles/ui-kit.css`** (reference: **`ui-kit.html`**).

| Section | Component | Anchor | Notes |
|---------|-----------|--------|--------|
| Hero | `src/components/home/HomeHeroSection.jsx` | - | Top spacing on `.CC__home-hero` (inner uses `.CC__container`; avoid putting vertical padding on the same node as `.CC__container` - shorthand `padding: 0 …` resets `padding-top`) |
| Most popular | `HomeExtensionsSection.jsx` | `#ext` | Three curated cards from `all-extensions.json` via `publicExtensions.js` |
| All extensions | same | - | Same catalog JSON; filter pills (`HOME_CATALOG_FILTERS`), pagination |
| Tools | `HomeWebToolsSection.jsx` | `#tools` | Driven by `home-tools.json` |
| Instagram reels | `HomeInstagramReelsSection.jsx` | `#reels` | `src/data/home-instagram-reels.json` + `public/home-instagram-reels/` - refresh with **`npm run sync-home-instagram-reels`** (no Meta API; build-time og scrape) |
| About | inline in `HomePage.jsx` | `#about` | Legacy **`AppsGridSection`** (`#apps`) is commented out - use extension sections above instead |

**Shared section spacing:** add **`CC__home-section`** to homepage blocks; use **`CC__home-section--follow`** when a section sits directly under another (e.g. All extensions after Most popular). Tokens on **`.CC__home`**: `--CC__home-section-gap-top`, `--CC__home-section-pad-bottom`.

**Shared extension UI:** `src/components/home/HomeExtensionShowcaseCard.jsx`, **`HomeExtensionShowcase.css`**, grid class **`CC__home-extensions__grid`** (3 columns desktop). Thumbnail links to Chrome Web Store; video modal is disabled for now (commented in section).

**English copy on cards and `/apps/:slug`:** `src/utils/appDisplayText.js` + **`appTagline()`** / **`appFilterLabel()`** in `apps.js`. Prefer English `description.short` when store `tagline` is non-English; optional overrides in `apps-custom-data.json` (`tagline` on matching slug/id).

**Home extension data:** Marketing sections read **`src/data/all-extensions.json`** (not raw `apps.json`). Use **`src/utils/publicExtensions.js`** (`getHomeCatalogExtensionViews`, `getPublicExtensionAsAppBySlug`, etc.). Extension landing pages, charts, and `/apps` grid still use **`apps.json`**.

---

## Public extension catalog (`all-extensions.json`)

Cross-site feed and **source of truth for homepage extension UI** (safe, public fields only).

| Output | Purpose |
|--------|---------|
| **`src/data/all-extensions.json`** | Imported by the React app at build time |
| **`https://codedcitadel.com/all-extensions.json`** | Same JSON copied to `public/` for third-party `fetch` |

**Generator:** `npm run generate-all-extensions` · **Logic:** `back-end/lib/public-extensions-feed.mjs` · **Home categories:** `shared/home-extension-catalog.mjs` (shared with `homeExtensionFilters.js`).

**Pipeline (full `build`):** After `apps.json` is synced and stats computed → `generate-all-extensions` writes both JSON files → Vite bundles `src/data/all-extensions.json` into the SPA and copies `public/all-extensions.json` to `dist/`.

**Top-level fields:**

- `schemaVersion`, `generatedAt`, `catalogUpdatedAt`, `siteUrl`, `count`
- **`homeCatalogFilters`** - chip counts for All / Instagram / YouTube / Claude / Gmail / Discord (homepage-visible extensions only; respects hidden slugs)
- **`extensions[]`** - one object per listed (or discontinued) extension

**Per extension (high level):** `slug`, `title`, **`shortDescription`** (Chrome **`tagline`**: `apps-custom-data.json` → `taglineEn` → `apps.json` `tagline`; not `description.short`), `description` (full store/listing body), `image`, `heroImage`, `screenshots`, `users`, `totalInstalls`, `homeCategory`, store `category`, `tags`, `urls` (landing, Chrome Web Store, blog, GitHub, YouTube, privacy), `build`, `quickStartHtml`, etc.

**Omitted (not public):** Revenue, analytics time series, regional breakdowns, internal hashes.

**CORS:** GitHub Pages does not add `Access-Control-Allow-Origin` by default. Server-side consumers can read the URL as-is; browser `fetch` from other origins may need a CDN header rule (e.g. Cloudflare) on `/all-extensions.json`.

After changing category rules, hidden slugs, or feed shape → edit **`shared/home-extension-catalog.mjs`** and/or **`public-extensions-feed.mjs`**, then **`npm run generate-all-extensions`** (or full build). Commit **`src/data/all-extensions.json`** and **`public/all-extensions.json`** together.

---

## Link-in-bio pages (`/links`, `/guides`)

Minimal layouts (no site header/footer). Shared UI lives in **`src/components/linksHub/`**:

| File | Role |
|------|------|
| `linksHub.css` | Shared cell/list styles (`CC__links-*`). List cells use a subtler hover than global `CC__ext-cta`. |
| `LinksHubCell.jsx` | Icon + title + optional subtitle; render as `<a>` or `<button>`. |
| `LinksHubHero.jsx` | Avatar + title + tagline. |
| `LinksHubSocial.jsx` | “Follow me on social media” + brand icons via **`@tabler/icons-react`**. **`/guides` only**. |

| Route | Page | Content |
|-------|------|---------|
| `/links` | `src/pages/LinksPage.jsx` | Extension links hard-coded in the page |
| `/guides` | `src/pages/GuidesPage.jsx` | `src/data/guides.json` + `src/utils/guides.js` |

**`/guides` behavior**

- Hero, tutorial cells, social footer (footer sits below the list/detail slider).
- **`url`**: slug → share **`/guides/{url}`** in reels.
- **`redirectUrl`**: opens in the **same tab** (list tap or direct URL). No slide panel.
- **`content`**: trusted HTML for inline guides; horizontal slide to detail; client-side routing (no full page reload).
- Thumbnails: **`public/guides-images/`** (or any path under `public/`).
- **`App.jsx`**: `routeTransitionKey()` treats `/guides` and `/guides/:slug` as one mount so transitions work.

**`guides.json` fields** (array under `"guides"`):

| Field | Required | Purpose |
|-------|----------|---------|
| `url` | yes | URL slug |
| `image` | yes | Cell thumbnail (public path) |
| `title` | yes | Cell title |
| `subtitle` | no | Second line on the cell |
| `redirectUrl` | no* | External tool link (same tab) |
| `content` | no* | HTML body for inline guide |

\*Use **`redirectUrl`** or **`content`** per entry, not both.

---

## Userscripts (`/scripts`)

ViolentMonkey / Tampermonkey-style scripts for in-browser consoles (not Chrome Web Store). **Source of truth for builds:** GitHub **`dpw1/violent-monkey-scripts`** on **`main`**. Local sibling `../violent-monkey-scripts` is for authoring and **`npm run dev`** (override with **`USERSCRIPTS_DIR`**).

### Sibling repo (`violent-monkey-scripts`)

Script logic and userscript metadata headers (`@name`, `@version`, `@downloadURL`, `@updateURL`, `==CC-HowTo==`, etc.) live in the **violent-monkey-scripts** project, not in this React app. On disk it typically sits next to this repo:

```
D:\CodedCitadel\
  landing-page\           ← you are here (catalog, `/scripts` UI, static `.user.js` hosting)
  violent-monkey-scripts\ ← *.user.js sources
```

| | |
|---|---|
| **Local path** | `D:\CodedCitadel\violent-monkey-scripts` (or `../violent-monkey-scripts` from this repo) |
| **Script-side docs** | `../violent-monkey-scripts/documentation.md` - versioning, new scripts, GitHub workflow from the scripts repo perspective |
| **Web (GitHub)** | [https://github.com/dpw1/violent-monkey-scripts](https://github.com/dpw1/violent-monkey-scripts) |
| **Clone (HTTPS)** | `https://github.com/dpw1/violent-monkey-scripts.git` |
| **Default branch** | `main` |

That GitHub repo holds only `*.user.js` sources and its own `documentation.md`. **Pushing violent-monkey-scripts alone does not update [codedcitadel.com/scripts](https://codedcitadel.com/scripts)** until you regenerate and publish from **landing-page** (see **Live site vs GitHub** below).

**Policy - always push the scripts repo first**

Whenever you change anything under **`D:\CodedCitadel\violent-monkey-scripts\`** (or `../violent-monkey-scripts`):

1. **Commit and push to GitHub (`origin` / `main`) immediately** - do not leave script-only changes only on disk. GitHub is the durable source other machines and future builds should trust.
2. Then run the **landing-page** generate + publish flow so the live site matches what you just pushed.

**`npm run build` enforces this:** it runs **`check-userscripts-git`** on `D:\CodedCitadel\violent-monkey-scripts` (or `USERSCRIPTS_DIR`). If that folder has **uncommitted files** or **commits not on `origin`**, the **build fails** and prints `git add` / `git commit` / `git push origin main`. Skip only with **`USERSCRIPTS_GIT_CHECK=0`**. `npm run dev` does **not** run this check.

Skipping the GitHub push creates drift (stale local folder, CI, or another machine generating from old sources). Skipping the landing-page publish leaves [codedcitadel.com/scripts](https://codedcitadel.com/scripts) serving an older baked copy in `public/scripts/` even when GitHub is up to date.

**End-to-end workflow (ship to live)**

1. Edit `*.user.js` in **violent-monkey-scripts** (bump **`@version`** when users should get updates).
2. **Commit + push to `origin` `main` right away** (step 1 of the policy above).
3. In **landing-page**, run **`npm run generate-userscripts`** or full **`npm run build`**. The generator **clones/refreshes `main` from GitHub** into `.cache/violent-monkey-scripts/` (not the possibly stale sibling folder), then copies into `public/scripts/`, refreshes `src/data/userscripts.json`, and syncs how-to images / preview media.
4. Commit landing-page outputs (`userscripts.json`, `public/scripts/`, new `public/scripts-media/`) and deploy (`publish-to-github.bat` or your usual GitHub Pages flow). The live site is still static - it updates when this publish lands, using whatever was on GitHub **`main`** at generate time.

Live URLs after publish:

| What | Where |
|------|--------|
| Catalog & detail pages | `https://codedcitadel.com/scripts`, `/scripts/:slug` |
| Install / update files | `https://codedcitadel.com/scripts/{slug}.user.js` - keep `@downloadURL` and `@updateURL` on that pattern |

**Generator:** `back-end/generate-userscripts.mjs` + `back-end/lib/userscripts.mjs` + **`back-end/lib/fetch-userscripts-from-github.mjs`**. **Dev watch:** `back-end/vite-plugin-userscripts-dev.mjs` regenerates from the **local** sibling (`USERSCRIPTS_FROM_GITHUB=0`) so unpushed edits still hot-reload.

| URL | Role |
|-----|------|
| `/scripts` | Index: hero (“Open source and safe.”), **How to use** modal (`ScriptHowToModal`), catalog grid + `HomeFilterChips` |
| `/scripts/:slug` | Detail: hero (text + optional preview video), **Copy code** / **Install via ViolentMonkey** - **no** on-page source viewer; **All extensions** grid at bottom (`HomeExtensionsSection`, `showPopular={false}`) |
| `/scripts/{slug}.user.js` | **Static file** under `public/scripts/` (`@downloadURL` / Install). **Not** a React route. |

### Vite dev: `/scripts/:slug` vs static files

`public/scripts/*.user.js` is served as static files and **shadows** SPA routes, so `/scripts/spotify-mass-unfollow` can 404 in dev/preview. **`scriptsHtmlFallbackPlugin`** in `vite.config.js` rewrites extensionless `/scripts/{slug}` to `index.html` (middleware runs before static). Production: GitHub Pages serves `.user.js` only when the path ends in `.user.js`; slug pages are SPA. **Prerender:** `vite.config.js` includes `/scripts` and each live slug from `userscripts.json` for static HTML at build time.

### UI components (agents)

| Piece | Path |
|-------|------|
| Pages | `src/pages/ScriptsIndexPage.jsx`, `ScriptLandingPage.jsx`, `ScriptsPage.css` |
| Cards / actions | `src/components/scripts/ScriptCard.jsx`, `ScriptActions.jsx`, `ScriptCopyModal.jsx`, `ScriptHowToModal.jsx`, `ScriptHowToSection.jsx` |
| Clipboard | `src/utils/userscriptSource.js` strips `==CC-HowTo==` from copied text |
| Tracking | `src/hooks/useScriptEvents.js`, `src/lib/pluginEvents.js` |
| Nav | `SiteHeader` Tools → `/scripts`; optional entry in `src/data/home-tools.json` |

**Navigation UX:** `ScrollToTop.jsx` resets scroll on route change (temporarily sets `scroll-behavior: auto` to beat `html { scroll-behavior: smooth }` in `App.css`). Script cards use whole-card click → detail; detail page sets `scrollOnPageChange={false}` on `HomeExtensionsSection` so pagination does not scroll away from the hero.

### `==CC-HowTo==` block (authoring)

Inside the `.user.js` file, between `// ==CC-HowTo==` and `// ==/CC-HowTo==`:

- Numbered steps: `// 1. …`, `// 2. …`
- **Links in the copy modal:** markdown `[label](https://…)` in step text → stored as `parts[]` with `href` in `userscripts.json`; `ScriptCopyModal` renders `<a target="_blank">`. If no markdown link, generator may auto-link phrases like “Go to **Spotify**” using the script’s first `@match` origin (`linkifyHowToText` in `userscripts.mjs`).
- **Screenshots - public website files only (never `D:\` / `C:\` / Downloads):**
  1. Put the image in **violent-monkey-scripts:** `media/{slug}/howto-{n}.jpg` (e.g. `media/spotify-mass-unfollow/howto-2.jpg`).
  2. In the how-to block, reference the **site path** visitors will load:
     `// @image /scripts-media/{slug}/howto-{n}.jpg`
  3. Generate copies `media/{slug}/howto-*` → `public/scripts-media/{slug}/`. Live URL: `https://codedcitadel.com/scripts-media/{slug}/howto-{n}.jpg`.
  4. **Do not** use `D:/GoogleChromeDownloads/…` or any machine-local path. Those are invisible to other users; the generator warns and ignores them.
- Clipboard copy **omits** the whole how-to block (`userscriptSource.js`).

**Custom catalog fields:** `src/data/userscripts-custom-data.json` per slug - e.g. `videoSource` (absolute path to a screen recording for card/detail preview).

**Preview videos:** `back-end/lib/optimize-userscript-video.mjs` writes `preview.mp4`, optional `preview.webm`, `poster.jpg` (720px, 18fps, no audio). Requires **`ffmpeg`** on PATH. Locked files may log `EBUSY` on delete - non-fatal.

### Versioning (`@version`) - last segment is **always three digits**

`@version` in **violent-monkey-scripts** must be `MAJOR.MINOR.XXX` where **XXX is exactly three digits**. Never ship `1.1.0` or `1.1.1`.

| Wrong | Correct |
|-------|---------|
| `1.1.0` | `1.1.001` |
| `1.1.1` | `1.1.001` |
| `1.0.2` | `1.0.002` |
| `2.0.10` | `2.0.010` |

**Increment:** add **1** to the patch, keep the zeros: `1.1.001` → `1.1.002` → `1.1.003` → … → `1.1.009` → `1.1.010`. After `1.1.999` → `1.2.000`.

**New script:** start at **`1.0.001`**. Current **spotify-mass-unfollow** is **`1.1.001`**; next change is **`1.1.002`**.

Per release: bump `@version` (three-digit patch) → `@downloadURL` / `@updateURL` = `https://codedcitadel.com/scripts/{slug}.user.js` → push scripts repo → **`npm run generate-userscripts`** (or full build) here → publish.

### Adding a new script (sibling repo)

1. Add `{slug}.user.js` in **violent-monkey-scripts** (slug = URL segment, e.g. `spotify-mass-unfollow.user.js`).
2. Standard userscript headers; add `// ==CC-HowTo==` … `// ==/CC-HowTo==` when the site copy modal should show steps (see **==CC-HowTo==** above).
3. Start **`@version`** at **`1.0.001`**. Next publish is `1.0.002`, then `1.0.003`, never `1.0.0`.
4. Run **`npm run generate-userscripts`** in landing-page; optional overrides in **`src/data/userscripts-custom-data.json`** (`videoSource`, etc.).
5. Commit generated artifacts in **both** repos when shipping.

### Live site vs GitHub (fetch at build time)

**Yes - the generator pulls `*.user.js` from GitHub `main` on `npm run generate-userscripts` and `npm run build`.** The public site itself is still **static** (GitHub Pages): visitors do **not** hit GitHub on each page load. Live URLs update when you **publish landing-page** after that generate.

The scripts repo is **private**, so anonymous `raw.githubusercontent.com` / unauthenticated API **404**. Fetch uses **`git clone` / `git fetch`** with your machine’s Git credentials, or **`GITHUB_TOKEN`** from `.env` (same token as extension changelogs). Cache: **`.cache/violent-monkey-scripts/`** (gitignored).

| Goal | Supported? | Notes |
|------|------------|--------|
| GitHub always has latest script source | Yes | **Immediate push** after every scripts-repo edit (policy above). |
| Build uses GitHub `main`, not a stale sibling folder | **Yes** | Default for `generate-userscripts` / `build` / publish. |
| Live site matches GitHub | After publish | Push scripts → generate (GitHub) → publish landing-page. |
| Live site updates **without** republishing landing-page | **No** | Static hosting; would need Actions + auto-deploy or a Worker proxy. |
| `npm run dev` uses unpushed local edits | **Yes** | Dev plugin sets **`USERSCRIPTS_FROM_GITHUB=0`** and watches the sibling folder. |

**Env**

| Variable | Effect |
|----------|--------|
| *(default)* | Fetch GitHub `main` into `.cache/violent-monkey-scripts/` |
| **`USERSCRIPTS_DIR`** | Use this folder instead (skips GitHub) |
| **`USERSCRIPTS_FROM_GITHUB=0`** | Use sibling `../violent-monkey-scripts` |
| **`USERSCRIPTS_REQUIRED=1`** | Fail the build if GitHub fetch (and local fallback) cannot load scripts |
| **`USERSCRIPTS_GIT_CHECK=0`** | Skip the pre-build “local scripts repo must be pushed” gate |
| **`GITHUB_TOKEN`** | Auth for private clone when Git credential helper is unavailable |
| **`USERSCRIPTS_GITHUB_OWNER` / `USERSCRIPTS_GITHUB_REPO` / `USERSCRIPTS_GITHUB_BRANCH`** | Override repo/branch (defaults `dpw1` / `violent-monkey-scripts` / `main`) |

If GitHub fetch fails: **`USERSCRIPTS_REQUIRED=1`** (publish) **fails the build**; otherwise generate may use the sibling folder if it has `*.user.js`.

How-to screenshots live in **violent-monkey-scripts `media/{slug}/howto-{n}.*`** and are referenced as **`/scripts-media/{slug}/howto-{n}.*`**. Never `D:\` paths.

### Publish / env

- **`npm run build`** and **`publish-to-github.bat`** run **`check-userscripts-git`** then `generate-userscripts` (GitHub `main`).
- **`USERSCRIPTS_REQUIRED=1`** on publish → missing/unreadable sources **fail** the build.
- Commit **`src/data/userscripts.json`**, **`public/scripts/*.user.js`**, and any new **`public/scripts-media/`** assets together.

### Copy / install analytics (Supabase)

Same **`event_tracker`** table as extension flows. Event types **`copy_click`** / **`install_click`** with slugs **`script:{slug}`**. Unique visitors via FingerprintJS (`pluginEvents.js`); optional RPC **`get_event_counts`**. UI shows copy/install counts on cards and detail **only when count ≥ 10**. Deduplication: admin SQL `admin/event_tracker_unique_visitor.sql` (unique index on visitor + action + slug).

### Script implementation notes (sibling repo)

Logic for each site lives in **`violent-monkey-scripts/`**, not in the React app. Example: `spotify-mass-unfollow.user.js` - checkboxes on cards, capture-phase clicks on the card to toggle selection without opening Spotify’s link, floating Unfollow + selected list + post-run `.txt` download prompt. Keep `@version` as a **three-digit patch** (`1.1.001`, then `1.1.002`) when users should update from `@updateURL`.

Shared filter chips on index: `HomeFilterChips.jsx` + `HomeExtensionCategoryIcon.jsx` (e.g. Spotify uses Simple Icons green logo).

---

## Prompts (`/prompts`)

Copy-paste AI prompts hosted on the landing page. **Source of truth:** `prompts/{slug}.txt` in this repo (not a sibling GitHub project).

Live URLs after publish:

| What | Where |
|------|--------|
| Catalog and detail pages | `https://codedcitadel.com/prompts`, `/prompts/:slug` |
| Download / raw file | `https://codedcitadel.com/prompts/{slug}.txt` - SPA slug pages omit `.txt` |

### Authoring

Put a `.txt` file in **`prompts/`**. Filename (without `.txt`) is the URL slug (`ai-mimic-writing-style.txt` → `/prompts/ai-mimic-writing-style`).

Header lines, then a line that is only `|||`, then the prompt body (what Copy and the public `.txt` contain):

```
title:"AI mimic writing style"
subtitle:"Paste your writing. Get a style guide another AI can follow."
youtube:"https://www.youtube.com/..."
|||

<prompt body>
```

Quotes around values are optional. **`youtube`** (or **`tutorial`**) is optional; when set, the detail page shows **Watch tutorial**.

Then run **`npm run generate-prompts`** (or full **`build`**). Dev watch: **`vite-plugin-prompts-dev.mjs`** regenerates when files under `prompts/` change.

**Generator:** `back-end/generate-prompts.mjs` + `back-end/lib/prompts.mjs`.

| URL | Role |
|-----|------|
| `/prompts` | Index: hero (“Copy and paste.”), **How to use** modal, catalog grid |
| `/prompts/:slug` | Detail: title, subtitle, **Copy**, optional YouTube, scrollable prompt preview, **All extensions** at the bottom |
| `/prompts/{slug}.txt` | **Static file** under `public/prompts/` (body only). **Not** a React route. |

### Vite dev: `/prompts/:slug` vs static files

Same as scripts: `public/prompts/*.txt` can shadow SPA routes. **`scriptsHtmlFallbackPlugin`** in `vite.config.js` also rewrites extensionless `/prompts/{slug}` to `index.html`. **Prerender:** `/prompts` and each live slug from `prompts.json`.

### UI components

| Piece | Path |
|-------|------|
| Pages | `src/pages/PromptsIndexPage.jsx`, `PromptLandingPage.jsx`, `PromptsPage.css` (plus `ScriptsPage.css` layout) |
| Cards / actions | `src/components/prompts/PromptCard.jsx`, `PromptActions.jsx`, `PromptHowToModal.jsx`, `PromptHowToSection.jsx` |
| Data | `src/utils/prompts.js` + `src/data/prompts.json` |
| Nav | `SiteHeader` Tools → `/prompts`; home card in `src/data/home-tools.json` |

Copy fetches `/prompts/{slug}.txt` (body only) and uses `copyTextToClipboard`. Commit **`src/data/prompts.json`** and **`public/prompts/*.txt`** with the source `.txt` files.

### Adding a new prompt

1. Add `prompts/{slug}.txt` with `title` / `subtitle` / optional `youtube`, then `|||`, then the body.
2. Run **`npm run generate-prompts`**.
3. Commit `prompts/`, `src/data/prompts.json`, and `public/prompts/`.

---

## Steam Price Tracker (`/tools/steam-price-tracker`)

Website SaaS (no Chrome extension in this repo). Users pick a Steam game, set a price or %‑off target, confirm email (double opt‑in), then get one alert email when the target hits (hourly cron).

### Architecture

| Piece | Location | Notes |
|--------|----------|--------|
| Public UI | `src/pages/SteamPriceTrackerPage.jsx`, `src/components/steamPriceTracker/*`, `SteamPriceTrackerPage.css` | Calls Worker only; **no** `VITE_SUPABASE_*` for this tool |
| API client | `src/lib/steamPriceTrackerApi.js` | Base URL from `VITE_STEAM_PRICE_TRACKER_API_URL` |
| Worker | `workers/steam-price-tracker-api/` | Wrangler; dedicated Cloudflare account in `wrangler.toml` |
| Database | Dedicated Supabase project | **`https://wpvxyhunvssfgnqxquyb.supabase.co`**. Schema **`supabase/steam-price-tracker.sql`**; RLS on, **no anon policies** - service role only |
| Email | Resend | From `alerts@mail.codedcitadel.com` (domain `mail.codedcitadel.com` on Resend) |
| Bot check | Cloudflare Turnstile | Site key in repo `.env` / GitHub secret; secret on Worker |
| Admin | `admin/` → sidebar **Steam Price Tracker** | Static Worker secret `ADMIN_BEARER_TOKEN_STEAM_PRICE_TRACKER` (does not expire). Load it from gitignored **`admin/spt-admin-secrets.local.js`** (`window.STEAM_PRICE_TRACKER_ADMIN_TOKEN`) or paste once into the panel (`localStorage` key `STEAM_PRICE_TRACKER_ADMIN_TOKEN`). **`admin/steam-price-tracker-admin.js`**, **`admin/spt-admin-config.js`**, example **`admin/spt-admin-secrets.local.example.js`** |

**Isolation:** Use env names `*_STEAM_PRICE_TRACKER` and a separate Supabase + Cloudflare account from image-search / other Citadel tools.

### Product rules (current)

- **Multiple alerts per email:** Same game can have **more than one** live alert (different targets). Caps are **unique live games** (`pending` + `active` appids): **Basic 1**, **Plus 50**, **Pro 1000**. Extra alerts on a game you already watch do not consume another slot. **`tracker_whitelist`** emails are **Pro Users** (unlimited live games; seed: `possesswithin@gmail.com`). Paid plan is stored on `subscribers.plan` / `plan_until` (Stripe webhook).
- **Default price target:** 50% of the current Steam price, rounded to the nearest **cent**. Users can type any money amount (e.g. `83.44`). Display uses the region decimal mark (BRL `83,44`, USD `83.44`). API thresholds stay in **cents**.
- **Free = 0:** A **price** alert fires when `final_cents <= threshold`. If Steam reports the game as free / `$0`, that is **0 cents**, so a “notify at $5” alert **does** email. If Steam omits a price (`final_cents` is `null`), we **do not** notify. Creating an alert when the game is already at/below target is rejected (`alreadyAtTarget`).
- **Edit:** My alerts → **Edit** → `PATCH /v1/alerts/:id?token=` with `{ kind, threshold }` (price threshold in **cents** in API).
- **One email per subscriber** can still only have one **active** slot in the old schema; existing DBs must run **`supabase/steam-price-tracker-migrate-multi.sql`** (drops one-alert-per-subscriber index + unique on game/kind).
- **Confirm / manage emails:** Worker uses the **request Origin** when it is `localhost` / `127.0.0.1` (any port) so local testing links land on Vite. Production stays `SITE_ORIGIN_STEAM_PRICE_TRACKER` (`https://codedcitadel.com`). Confirm URLs include `&site=`; `handleConfirm` validates that origin (open-redirect safe). Cron / triggered emails always use production.
- **Manage:** `GET /v1/alerts?token=` lists alerts and attaches matching **`app_prices`** (currency, current price) plus **`price_history`** (first observed price, then each later change). UI formats money from `app_prices.currency` or `currencyForCountry(country_code)` - never assume USD. Game titles on `/alerts` link to SteamDB (`https://steamdb.info/app/{id}/`).
- **Price history:** Shared per `appid` + region in Supabase **`price_history`**. Creating an alert seeds the starting price; hourly cron writes a row only when Steam's price or discount changes. My alerts shows **Changes (N)** when the game moved after the user started watching (green = last change was cheaper, red = more expensive). Click opens **`SptPriceHistoryModal`**: existing **`SptModal`** shell and the same Chart.js orange line graph as live extension analytics. Apply **`supabase/steam-price-tracker-migrate-price-history.sql`** if the live DB predates the table/index.
- **Session-ish email:** Create-alert and list-alerts store the address in `localStorage` (`steamPriceTrackerEmail`). Tracker hero **Profile** menu (`SptAccountMenu.jsx`) shows **Profile (Free / Plus / Pro)** plus **My alerts**, **My license**, **Billing** when paid via Stripe (`canManageBilling`), **Add email** when no email is saved (scrolls to `#spt-form`), and **Logout** when an email is saved (clears alert email + manage token + `sptEntitlement` cache, not Stripe license keys on this browser).
- **Plan badge (no password login):** When an alert email is stored, the UI calls Worker **`POST /v1/entitlement`** (whitelist **Pro Users**, `subscribers.plan`, or Stripe grants by email). Result is cached in **`localStorage`** key **`sptEntitlement`** for **24 hours**. Cache is cleared on successful license redeem, checkout fulfill, or license sync that updates the grant; then entitlement is refreshed immediately. Profile label merges this with the local Stripe grant (`sptBillingGrant`).
- **Search vs wishlist:** Picked game state is separate (`searchGame` vs wishlist flow) so switching tabs does not leak the other mode’s selection.

### Public UI notes (agents)

- **Top spacing:** Tracker, `/alerts`, and `/confirmed` share **`.CC__spt-shell`** (`SteamPriceTrackerPage.css`) for `padding-top`. Do **not** put vertical padding on the same node as **`.CC__container`** - that class’s `padding: 0 …` shorthand resets `padding-top` (homepage docs say the same).
- **Mode tabs:** **Search a game** and **Import wishlist** (`.CC__spt-modes`) stay visible on the tracker form at all times; they are not hidden when a mode is active.
- **Search a game:** After a game is picked, region picker sits **next to** `.CC__spt-picked-copy`. Target is **price only** (`GamePriceFields.jsx`) - no separate “% off” alert type. The UI still shows **(N% off)** next to the amount when it can be derived from list price vs the user’s target (`percentOffFromTargetPrice` in `steamPriceTrackerApi.js`). Email + **Confirm** on one row; privacy note; Turnstile **below** the note (explicit render when a game is selected).
- **Money display:** Format and currency symbol follow the **region** (`currencyForCountry(cc)`, `localeForCountry(cc)`), not raw `item.currency` from Steam when the shop returns USD for a non-US region.
- **`GET /v1/low`:** 2-year Steam historical low via IsThereAnyDeal (`ITAD_API_KEY_STEAM_PRICE_TRACKER`). If the secret is missing, the UI omits the line. Steam shop id in ITAD is **61**.

### Tracker landing (`ToolMain`, `/tools/steam-price-tracker` only)

Marketing blocks sit **below** `AlertForm` in `SteamPriceTrackerPage.jsx`. They use **`ui-kit.css`** primitives (`CC__card`, `CC__chip`, `CC__btn`, `CC__badge`) and page CSS in **`SteamPriceTrackerPage.css`** (`.CC__spt-block-*`, `.CC__spt-how`, `.CC__spt-plans`). Not shown on `/alerts` or `/confirmed`.

| Block | Classes / anchor | Notes |
|-------|------------------|--------|
| Form | `#spt-form` wraps `AlertForm` | Pricing **Get started** links scroll here |
| Hero eyebrow | `.CC__hero__tag` (`.CC__spt-hero-tag`) | “No login required, privacy-friendly.” Same pattern as homepage `HomeHeroSection.jsx` (`App.css`). |
| Hero intro | `.CC__spt-intro` | “Receive an email when a steam game hits a specific price or goes on sale.” |
| How it works | `.CC__spt-block-head` + `.CC__spt-how` | Section title **How does it work?**; subtitle “Pick a game, add your email, then wait for the sale alert.” Three `CC__card CC__card--lift` columns (stack on narrow viewports). |
| Pricing | `.CC__spt-block-head--pricing` + `.CC__spt-plans` | Title **Pricing**; tagline “For the price of 1 game per year, you can get many more.” Centered billing switch: `.CC__spt-billing` (`role="switch"`, defaults to **yearly**). Plan perks are line items in `.CC__spt-plan__pros`. Contact form below plans: `ContactSection` (same as `/contact`). |

**How-it-works cards** (image on top, then title, then subtitle). Art: **`public/steam-price-tracker/how-select.jpg`**, **`how-email.jpg`**, **`how-relax.jpg`** - flat vector, dark navy / orange Coded Citadel palette; decorative images (`alt=""`). Bump `?v=` on `img` src when replacing assets.

| Card title | Subtitle |
|------------|----------|
| Select your Steam game | Search by name or paste your Steam's wishlist to start tracking. |
| No account or login | Add your email only. We never ask you to create an account. |
| Relax until it drops | We’ll email you when it hits your price or lower. |

**Pricing tiers** - data in **`src/components/steamPriceTracker/sptPlans.js`** (`SPT_PLANS`, `formatUsd`, `planCheckoutAmount`, `yearlyDiscountPercent`, `maxYearlySavePercent`). Import from there in `SteamPriceTrackerPage.jsx` and billing UI.

| Tier | Games | Monthly | Yearly | Save % (yearly) |
|------|-------|---------|--------|-----------------|
| Basic | 1 | Free | Free | - |
| Plus | 50 | $2.99 | $19.99 | 44% |
| Pro | 1000 | $3.99 | $24.99 | 48% |

**Checkout UI (shared modal shell):**

| Piece | File | Role |
|-------|------|------|
| Modal shell | `SptModal.jsx` | Backdrop, panel, close **×** (always enabled on checkout) |
| Checkout flow | `SptCheckoutModal.jsx` | Steps, CTA, license redeem |
| Plan picker | `SptPlansPickerModal.jsx` | **Choose a plan** on `/license` |
| State + Stripe calls | `useSptCheckout.js` | `openPlan`, `handleStartCheckout`, polling |
| Styles | `SteamPriceTrackerPage.css` | **`.CC__spt-checkout*`** (`z-index: 5000`) |

**Subscribe flow:** **Subscribe** only opens the modal (no new tab yet). User sees two steps: (1) Proceed to the checkout, (2) Once it's completed, paste the license key below. Primary CTA **`Checkout $X.XX USD / year`** (or `/ month` from landing billing toggle). Subline: **No login | Safe checkout via Stripe**. If no alert email is stored, collect **receipt email** first (can differ from alert email). **Checkout** calls `POST /stripe/checkout-create`, tries to open Stripe in a new tab, then shows a **disabled CTA with inline spinner** while **`checkout-fulfill`** / **`license-sync`** polling runs until Plus/Pro unlocks. **SPT-** redeem in the same modal is always available. Close **×** is never disabled.

**Stripe backend:** No-login Checkout (`device_id` + `SPT-<uuid>` license key in session metadata). Paid access is the **license key**, not Stripe receipt email matching alert email. `POST /stripe/license-sync` attaches Plus/Pro to the alert email when provided. Post-pay redirect: **`/tools/steam-price-tracker/thanks?session_id=`** (copy key). Other devices / cleared storage: **`/tools/steam-price-tracker/license`**.

**My license (`LicenseMain`):** Shows stored key when present. **Buy a license** opens **`SptPlansPickerModal`**; choosing a plan opens the same **`SptCheckoutModal`** via **`useSptCheckout`** (`renderSptCheckoutModal` in `SteamPriceTrackerPage.jsx`).

**Billing client (tracker routes only):** `src/lib/steamPriceTrackerBilling.js` is dynamically imported from `SteamPriceTrackerPage.jsx` (landing, thanks, license) so `localStorage` billing keys stay off other site routes. Keys: `sptBillingDeviceId`, `sptBillingGrant`, `sptBillingLicenseKey`, **`sptEntitlement`** (24h email plan cache). **`src/lib/sptAccountView.js`** merges Stripe grant + entitlement for pricing CTAs: current paid plan shows **Manage billing** or **Current plan** (whitelist Pro without Stripe); lower tiers show **Included**; upgrades show **Subscribe** / **Upgrade**. Stripe portal: `POST /stripe/portal` (see Cloudflare billing boilerplate for Customer portal setup).

**Enforcement:** Worker caps match **SPT_PLANS** (1 / 50 / 1000 unique games). **`tracker_whitelist`** still bypasses the cap. Apply **`supabase/steam-price-tracker-migrate-stripe.sql`** before taking payments.

### Wishlist import (public UI)

Implemented in **`AlertForm.jsx`** with **`WishlistStepper.jsx`**, **`WishlistImport.jsx`**, and **`GamePriceFields.jsx`** (`compact` layout on step 3).

**Four-step progress bar** (`.CC__spt-steps`): numbered circles on one track, labels centered under each step. Completed steps show a checkmark. Steps the user has already reached are **clickable** (`maxReachable`) to jump back without a separate Return link on step 3/4.

| Step | Label | UI |
|------|--------|-----|
| 1 | Load wishlist | Paste URL + region + **Load**. How-to: link opens modal; image **`public/steam-price-tracker/wishlist-share-guide.jpg`**. Step 1 content wrapped in **`.CC__spt-process`**. **Back to search** returns to Search tab. |
| 2 | Select games | Grid: **4 columns** (desktop), **20 per page**, search-in-list filter. Toolbar: **Select all (N)** / **Unselect all (N)** for the current page (`N = visible count`). Primary: **Define the price for 1 game** / **Define prices for N games**. **Return** goes to step 1 (keeps loaded list). |
| 3 | Set prices | Header **`.CC__spt-picked-copy`**: title + subtitle (“We'll email you when a game hits the price you choose - or goes lower.”). **Free games** (`isFreeGame` in `steamPriceTrackerApi.js`) are dropped from the paid list; UI shows “adding price to N games” and an optional modal listing skipped free titles. **Bulk** block (`.CC__spt-bulk`): one price or % off applied to all paid games. One row per paid game: art + name + current price, then target price + **(N% off)** synced via **`GamePriceFields.jsx`** (`formatAmountInput` / locale decimals). Region picker in header; EUR uses **European Union** flag (`eu`), not Germany. **Add email** advances to step 4 (no submit yet). |
| 4 | Add email | Email field, privacy note, Turnstile, submit **Watch 1 game** / **Watch N games**. Form submit only runs on this step for wishlist mode. |

**Alerts created from wishlist** use `kind: 'price'` only; per-game thresholds come from step 3 (`targets` keyed by `appid`).

**Client cache (`localStorage`, `steamPriceTrackerApi.js`):**

| Key | TTL / behavior |
|-----|----------------|
| `steamPriceTrackerWishlistCache` | **24 hours** - URL, fetched items, selected ids, current step, mode. Restored on page load so refresh keeps the flow. |
| `steamPriceTrackerGameTargets` | No TTL - per-`appid` target `{ kind, cents, text, percentOff }` for search and wishlist. |

**Wishlist fetch (backend):**

- Worker **`GET /v1/wishlist?url=&cc=`** (`workers/steam-price-tracker-api/src/steam/wishlist.ts`, input parsing in **`urls.ts`**: profile id, `?st=` share token, `GetWishlist` / `GetWishlistSortedFiltered`).
- Local dev without Worker URL: Vite **`/__spt/wishlist`** (`back-end/lib/spt-wishlist-proxy.mjs`, wired in **`vite.config.js`**).
- Browser never calls Steam directly (CORS); same pattern as search proxy.

Deploy Worker after wishlist route changes: `cd workers/steam-price-tracker-api && npx wrangler deploy`.

### Worker API (summary)

| Method | Path | Auth |
|--------|------|------|
| GET | `/v1/search`, `/v1/price`, `/v1/resolve`, `/v1/wishlist`, `/v1/low`, `/v1/health` | Public (+ CORS) |
| GET | `/v1/alerts?token=` | Manage token; includes `app_prices` + `price_history` |
| POST | `/v1/alerts` | Turnstile when secret set |
| POST | `/v1/entitlement` | Public (CORS); body `{ email }` - plan for Profile / pricing (no Supabase in browser) |
| POST | `/stripe/checkout-create`, `/stripe/checkout-fulfill`, `/stripe/license-sync`, `/stripe/portal` | Public (CORS); no login |
| POST | `/stripe/webhook` | Stripe signature |
| PATCH | `/v1/alerts/:id?token=` | Manage token |
| DELETE | `/v1/alerts/:id?token=` | Manage token |
| POST | `/v1/alerts/:id/rearm?token=` | Manage token |
| GET | `/v1/confirm`, `/v1/unsubscribe` | Email links |
| GET/POST/DELETE | `/v1/admin/*` | Bearer admin token |

**CORS:** `codedcitadel.com`, `localhost` / `127.0.0.1`, and **`Origin: null`** (static `admin/index.html` opened as `file://`).

Cron: `0 * * * *` in `wrangler.toml` → `src/cron.ts`.

Deploy Worker: `cd workers/steam-price-tracker-api && npx wrangler deploy`. Secrets: **`supabase/README-steam-price-tracker.md`**. Cloudflare **cannot** read secret values after `wrangler secret put`.

### Site env & CI

**Repo root `.env` (gitignored):**

- `VITE_STEAM_PRICE_TRACKER_API_URL` - Worker URL (required for search/alerts in dev and build)
- `VITE_TURNSTILE_SITE_KEY_STEAM_PRICE_TRACKER` - public Turnstile sitekey
- `VITE_STRIPE_TEST_MODE_STEAM_PRICE_TRACKER` - `true` in local `.env` for Stripe test Checkout; omit or `false` on the production Pages build

**GitHub Actions** (`.github/workflows/deploy.yml`): repository secrets for Pages build: `VITE_STEAM_PRICE_TRACKER_API_URL`, `VITE_TURNSTILE_SITE_KEY_STEAM_PRICE_TRACKER`, `VITE_STRIPE_TEST_MODE_STEAM_PRICE_TRACKER` (optional; omit or `false` for production). **Do not** put Stripe secret keys or price IDs in repo `.env` - those are Worker-only (see below).

**Worker secrets (production):** `wrangler secret put` from `workers/steam-price-tracker-api/` (Stripe keys, price IDs, Supabase service role, Resend, Turnstile secret, etc.). **Never** commit **`workers/steam-price-tracker-api/.dev.vars`** (gitignored). Copy from **`.dev.vars.example`**. Local Worker: `npm run dev` in that folder loads `.dev.vars` automatically.

### Local dev

- `npm run dev` - Vite (5173/5174/…). Worker CORS allows any `localhost` / `127.0.0.1` port.
- For real checkout against your machine: run **`wrangler dev`** in `workers/steam-price-tracker-api` and set `VITE_STEAM_PRICE_TRACKER_API_URL=http://127.0.0.1:8787` (or deployed Worker URL).
- Run **`supabase/steam-price-tracker-migrate-stripe.sql`** on the SPT Supabase project before checkout create (needs `spt_stripe_license_pending` and related tables).
- Request a **new** manage/confirm email **from localhost** so the link uses that origin. Old emails still point at production (`localStorage` is per-origin).
- Without `VITE_STEAM_PRICE_TRACKER_API_URL`, game search falls back to Vite middleware **`/__spt/search`** (`vite.config.js` → Steam storesearch).
- Turnstile uses **explicit** render in `AlertForm.jsx` after a game is selected (search) or on wishlist **step 4** (email).
- Without Worker URL, wishlist load uses **`/__spt/wishlist`** (same as **`/__spt/search`** for search).

### Admin UI (static)

Open `admin/index.html#/steam-price-tracker/alerts`. Subtabs: **Alerts**, **Pro Users** (`#/steam-price-tracker/pro-users`; old `#/.../whitelist` still works). No Health/Funnel tabs.

**Alerts table:** email, **Pro user?** (yes/no from `tracker_whitelist`), games (**View all** modal if more than one; game names link to `store.steampowered.com/app/{appid}/`), ccy, last checked (`app_prices.checked_at` as “X hours ago”), last checked price. Games modal: fixed height with scroll. **Pro Users** tab is whitelist CRUD (API still `/v1/admin/whitelist`).

Panel shows Worker + Supabase URLs from **`spt-admin-config.js`** (Worker also from `/v1/health` `supabaseHost`). Defaults: `https://steam-price-tracker-api.codedcitadel-51b.workers.dev` and `https://wpvxyhunvssfgnqxquyb.supabase.co`.

### Agent pointers

| Task | Where |
|------|--------|
| Schema + grants + whitelist table | `supabase/steam-price-tracker.sql`; live DB migrations → `steam-price-tracker-migrate-multi.sql`, `steam-price-tracker-migrate-stripe.sql`, `steam-price-tracker-migrate-price-history.sql` |
| Env cheat sheet | `supabase/README-steam-price-tracker.md` |
| Worker tests | `workers/steam-price-tracker-api` → `npm test` |
| Privacy route | `src/content/privacy/steam-price-tracker.jsx`; prerender in `vite.config.js` |
| Home card | `src/data/home-tools.json` |
| Header nav | `SiteHeader.jsx` → Tools dropdown |
| Wishlist import UI | `WishlistImport.jsx`, `WishlistStepper.jsx`, `GamePriceFields.jsx`; styles in `SteamPriceTrackerPage.css` (`.CC__spt-steps`, `.CC__spt-wish-*`) |
| Plan prices + display helpers | `src/components/steamPriceTracker/sptPlans.js` |
| Modal shell + checkout | `SptModal.jsx`, `SptCheckoutModal.jsx`, `SptPlansPickerModal.jsx`, `useSptCheckout.js` |
| Price change graph on My alerts | `TrackedList.jsx` **Changes (N)**; `SptPriceHistoryModal.jsx`; Worker `price-history.ts` + cron |
| Tracker landing (how / pricing) | `SteamPriceTrackerPage.jsx` (`ToolMain`, `BillingSwitch`, `PaidPlanCards`); `SteamPriceTrackerPage.css` (`.CC__spt-how`, `.CC__spt-plans`, `.CC__spt-checkout`); art `public/steam-price-tracker/how-*.jpg` |
| My license + buy flow | `SteamPriceTrackerPage.jsx` (`LicenseMain`, `renderSptCheckoutModal`); Profile → `SptAccountMenu.jsx` |
| Stripe billing client | `steamPriceTrackerBilling.js`; Worker `workers/steam-price-tracker-api/src/stripe.ts`; migration `supabase/steam-price-tracker-migrate-stripe.sql` |
| Wishlist API + dev proxy | `workers/.../wishlist.ts`, `urls.ts`; `spt-wishlist-proxy.mjs`; `fetchWishlist` in `steamPriceTrackerApi.js` |

---

## Image search (`/image-search`)

Reverse-image upload/URL tool: `src/pages/ImageSearchPage.jsx`, `src/components/imageSearch/`. **`/reverse-image-search`** redirects here.

Setup and env (Supabase Storage primary; optional Cloudflare Worker + R2): **`supabase/README-image-search.md`**, **`workers/image-search-api/README.md`**.

---

## `src/` layout (high level)

```
src/
  App.jsx              # Routes
  pages/               # One file per route
  components/          # Shared UI (header, blog grid, linksHub/, imageSearch/, steamPriceTracker/, home/, …)
  constants/           # e.g. featuredExtensionSlugs.js
  content/             # Privacy / terms JSX per slug
  data/                # apps.json, blog.json, guides.json, analytics JSON
  utils/               # apps.js, appDisplayText.js, blog.js, guides.js, …
  config/              # e.g. Supabase client
```

Static assets: **`public/`** (favicon, `blog-images/`, `guides-images/`, `image-search/`, downloads).

---

## `back-end/` layout (high level)

Node **build and sync scripts** only - not deployed as an API for the static site (Vite plugins may expose dev-only endpoints).

Important scripts:

- `generate-blog-manifest.mjs` - blog pipeline
- `generate-sitemap.mjs`
- `generate-all-extensions.mjs` - public catalog in `src/data/all-extensions.json` (app source of truth for marketing UI) and `public/all-extensions.json` (URL feed)
- `generate-userscripts.mjs` - fetch GitHub `violent-monkey-scripts` (or local override) → `public/scripts/` + `src/data/userscripts.json` (+ how-to images, video transcodes)
- `generate-prompts.mjs` - `prompts/*.txt` → `public/prompts/` + `src/data/prompts.json`
- `lib/fetch-userscripts-from-github.mjs` - shallow clone/refresh into `.cache/violent-monkey-scripts/`
- `lib/check-userscripts-git.mjs` - **`npm run check-userscripts-git`**: fail if sibling scripts repo is dirty or not pushed
- `lib/userscripts.mjs` - header parse, `parseHowToSteps`, `parseHowToMarkdown`, `linkifyHowToText`
- `extract-chrome-apps.mjs` / `sync-apps-custom-data.mjs`
- `fetch-website-analytics.mjs` (manual; not in `fetch-live-stats`), `maybe-fetch-extension-changelogs.mjs`, `fetch-youtube-videos.mjs`, …

See `package.json` `"scripts"` for the full chain.

---

## `admin/`

Internal dashboards (HTML/JS) for extension accounts, quotas, churn, etc. Linked from extension ops docs in sibling repos; not part of the React app routes. **Steam Price Tracker:** alerts by email (last check / price / Pro user) + **Pro Users** CRUD (`tracker_whitelist`; Worker admin API, static bearer token in `spt-admin-secrets.local.js` / `localStorage`).

---

## Blog writing, SEO, and voice

**If the user asks about blog posts, SEO, content briefs, keywords, schema, or how-tos for the site:**

1. **`back-end/seo-documentation.md`** - SEO workflow, links into vendored `back-end/claude-seo/`, blog checklist, manifest/sitemap commands.
2. **`back-end/writing-style.md`** - Coded Citadel blog voice (derived from existing `blogs/*.md`), frontmatter rules, structure.

Also useful:

- **`samples/seo-google-guide.md`** - Google Search fundamentals (local reference).
- **`blog-redirects.json`** - old slug → new slug when renaming posts.
- **`redirects.json`** - path → external URL for marketing short links (CWS, partner tools, etc.).

Do **not** invent blog voice from generic SEO templates alone; follow **`writing-style.md`** and **`seo-documentation.md`** together.

**Pre-publish checklist for agents:** **`AI-workflow/ai-updates-before-publish.md`** (build verification, quick-start, syndication). Note: that file’s live-stats section may still mention website GA from an older build chain - **`fetch-live-stats`** now only runs extension changelogs; see **Build pipeline** above.

---

## Deploy

Site is static output from Vite (`dist/`). `publish-to-github.bat` runs `npm run build` (including userscript sync from GitHub `violent-monkey-scripts`) then commits and pushes. Environment secrets for analytics live in `.env` (not committed); see `back-end/lib/load-env.mjs`. Blog syndication (Medium, Dev.to, etc.) is **not** part of `npm run build`.

---

## Quick agent checklist

- [ ] Read this file for scope (SPA vs `blogs/` vs `back-end/`).
- [ ] Blog change → edit `blogs/*.md` → **`npm run generate-blog-manifest`** manually (optional **`npm run apply-blog-views`**).
- [ ] Reel / guides hub → edit `src/data/guides.json` (+ images in `public/guides-images/`) → `npm run generate-sitemap`.
- [ ] Homepage hero / sections / spacing → `HomePage.css`, `CC__home-section`, `src/components/home/*`.
- [ ] Homepage tools row → edit `src/data/home-tools.json`.
- [ ] Userscripts → edit `../violent-monkey-scripts/*.user.js` → **commit + push to GitHub immediately** ( **`npm run build` fails** if you skip this) → generate/build pulls `main` from GitHub → commit `userscripts.json`, `public/scripts/`, `public/scripts-media/` → publish.
- [ ] Userscripts UI → `src/components/scripts/*`, `ScriptsPage.css`; do not expose raw source on detail page unless product changes.
- [ ] Prompts → edit `prompts/{slug}.txt` → **`npm run generate-prompts`** (or full `build`) → commit `prompts.json` and `public/prompts/`.
- [ ] Website GA JSON → **`npm run fetch-website-analytics`** (optional); build does **not** refresh `website-analytics.json`.
- [ ] Live-stats page changelogs → `fetch-live-stats` on build; portfolio JSON via **`prebuild`** / `generate-portfolio-analytics`.
- [ ] Homepage Instagram reels → edit `src/data/home-instagram-reels.json` or run **`npm run sync-home-instagram-reels`**.
- [ ] Homepage “Most popular” → `src/constants/featuredExtensionSlugs.js` (`HOME_MOST_POPULAR_LIMIT`).
- [ ] Homepage extension pills / hidden apps / `homeCategory` → **`shared/home-extension-catalog.mjs`** (re-exported in `homeExtensionFilters.js`).
- [ ] Public extension feed or homepage catalog data → **`back-end/lib/public-extensions-feed.mjs`** → **`npm run generate-all-extensions`** → commit `src/data/all-extensions.json` + `public/all-extensions.json`.
- [ ] Extension card or landing tagline/title → **`appTagline()`** / **`appFilterLabel()`**; fix English in `apps.json` or `apps-custom-data.json` after scrape if needed.
- [ ] Extension page copy (long body) → often `apps.json` or store scrape + `sync-apps-custom-data`.
- [ ] SEO / blog writing task → open **`back-end/seo-documentation.md`** and **`back-end/writing-style.md`**.
- [ ] Steam Price Tracker UI → `src/components/steamPriceTracker/` (including **`sptPlans.js`**, **`SptModal`**, **`SptCheckoutModal`**, **`useSptCheckout`**), `SteamPriceTrackerPage.jsx`; shared top pad **`.CC__spt-shell`**; landing **how-it-works** + **pricing** (`#spt-form`); checkout modal CTA **`Checkout … USD / …`**; API → `steamPriceTrackerApi.js`; never expose Supabase anon to the browser for this tool.
- [ ] Steam Price Tracker Worker / secrets / schema → **`workers/steam-price-tracker-api/`**, **`.dev.vars`** (local) or **`wrangler secret put`** (prod), **`supabase/README-steam-price-tracker.md`**; Stripe tables → **`supabase/steam-price-tracker-migrate-stripe.sql`**; multi-alert → **`steam-price-tracker-migrate-multi.sql`**; price history → **`steam-price-tracker-migrate-price-history.sql`**. Local magic links need a request from localhost after deploy.
- [ ] Steam Price Tracker admin → `admin/steam-price-tracker-admin.js`; Worker + Supabase URLs in `spt-admin-config.js`; put `ADMIN_BEARER_TOKEN_STEAM_PRICE_TRACKER` in gitignored `admin/spt-admin-secrets.local.js` (copy from `spt-admin-secrets.local.example.js`) so it never expires.
