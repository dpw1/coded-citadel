import { useMemo, useState } from 'react'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import PageSEO from '../components/PageSEO'
import HomeFilterChips from '../components/home/HomeFilterChips'
import HomeExtensionCategoryIcon from '../components/home/HomeExtensionCategoryIcon'
import ScriptHowToModal from '../components/scripts/ScriptHowToModal'
import ScriptCard from '../components/scripts/ScriptCard'
import { useScriptEvents } from '../hooks/useScriptEvents'
import {
  getAllUserscripts,
  getUserscriptHosts,
  scriptFileUrl,
  scriptsIndexPath,
} from '../utils/userscripts'
import '../App.css'
import './HomePage.css'
import '../components/home/HomeExtensionShowcase.css'
import './ScriptsPage.css'

function ScriptCardWithEvents({ script }) {
  const { trackCopyClick, trackInstallClick } = useScriptEvents(script.slug, {
    fetchCounts: false,
  })
  return (
    <ScriptCard
      script={script}
      fileUrl={scriptFileUrl(script)}
      trackCopyClick={trackCopyClick}
      trackInstallClick={trackInstallClick}
    />
  )
}

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Userscripts — Coded Citadel',
  description:
    'Open-source browser userscripts from Coded Citadel. No sketchy permissions. Paste in DevTools or install with ViolentMonkey.',
  url: 'https://codedcitadel.com/scripts',
}

export default function ScriptsIndexPage() {
  const scripts = useMemo(() => getAllUserscripts(), [])
  const hosts = useMemo(() => getUserscriptHosts(scripts), [scripts])
  const [hostFilter, setHostFilter] = useState('All')
  const [howToOpen, setHowToOpen] = useState(false)

  const catalogItems = useMemo(
    () => [
      {
        id: 'All',
        label: 'All',
        count: scripts.length,
        icon: (
          <HomeExtensionCategoryIcon
            category="All"
            size={16}
            className="CC__home-extensions__chip-icon"
          />
        ),
      },
      ...hosts.map((host) => ({
        id: host,
        label: host,
        count: scripts.filter((script) => script.hosts.includes(host)).length,
        icon: (
          <HomeExtensionCategoryIcon
            category={host}
            size={16}
            className="CC__home-extensions__chip-icon"
          />
        ),
      })),
    ],
    [hosts, scripts],
  )

  const visible = useMemo(() => {
    if (hostFilter === 'All') return scripts
    return scripts.filter((script) => script.hosts.includes(hostFilter))
  }, [hostFilter, scripts])

  return (
    <div className="CC__home">
      <PageSEO
        title="Userscripts — Paste or install with ViolentMonkey | Coded Citadel"
        description="Open-source userscripts with no sketchy permissions. Paste in DevTools or install with ViolentMonkey."
        canonicalPath={scriptsIndexPath()}
        jsonLd={JSON_LD}
      />
      <SiteHeader />
      <main>
        <section className="CC__home-hero" aria-label="Userscripts">
          <div className="CC__home-hero__inner CC__container">
            <div className="CC__hero__tag">
              <span className="CC__hero__tag-dot" aria-hidden="true" />
              <span className="CC__hero__tag-text">Open source and safe.</span>
            </div>
            <h1 className="CC__home-hero__title">
              Copy-paste scripts that allow you to customize websites
            </h1>
            <p className="CC__home-hero__lede">
              Small open-source scripts you paste in your browser or install with ViolentMonkey.
              No sketchy permissions, no hidden servers — you can read every line before you run
              it. Copy the code, or one-click install.
            </p>
            <div className="CC__home-hero__actions">
              <a href="#scripts" className="CC__btn CC__btn--primary CC__home-hero__btn">
                Browse scripts
              </a>
              <button
                type="button"
                className="CC__btn CC__btn--outline CC__home-hero__btn"
                onClick={() => setHowToOpen(true)}
              >
                How to use
              </button>
            </div>
          </div>
        </section>

        <ScriptHowToModal open={howToOpen} onClose={() => setHowToOpen(false)} />

        <section
          id="scripts"
          className="CC__home-extensions CC__home-extensions--catalog CC__home-featured CC__home-section CC__container"
          aria-label="All userscripts"
        >
          <h2 className="CC__home-featured__subsection-title">All scripts</h2>
          <HomeFilterChips
            items={catalogItems}
            activeId={hostFilter}
            onChange={setHostFilter}
            ariaLabel="Filter scripts by website"
          />
          <div className="CC__home-extensions__grid" role="list">
            {visible.length === 0 ? (
              <p className="CC__home-featured__empty">No scripts in this category yet.</p>
            ) : (
              visible.map((script) => (
                <ScriptCardWithEvents key={script.slug} script={script} />
              ))
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
