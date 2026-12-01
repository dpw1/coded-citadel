import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import PageSEO from '../components/PageSEO'
import HomeExtensionsSection from '../components/home/HomeExtensionsSection'
import ScriptActions from '../components/scripts/ScriptActions'
import ScriptPreviewVideo from '../components/scripts/ScriptPreviewVideo'
import { useScriptEvents } from '../hooks/useScriptEvents'
import {
  formatScriptStat,
  getUserscriptBySlug,
  scriptFileUrl,
  scriptPath,
  scriptsIndexPath,
} from '../utils/userscripts'
import '../App.css'
import './HomePage.css'
import '../components/home/HomeExtensionShowcase.css'
import './ScriptsPage.css'

function ScriptPageShell({ children }) {
  return (
    <div className="CC__home">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  )
}

function ScriptNotFound() {
  return (
    <ScriptPageShell>
      <PageSEO
        title="Script not found — Coded Citadel"
        description="No userscript matches this URL."
        canonicalPath={scriptsIndexPath()}
        robots="noindex, follow"
      />
      <main className="CC__container CC__scripts-missing">
        <Link to={scriptsIndexPath()} className="CC__scripts-back">
          All scripts
        </Link>
        <h1 className="CC__home-hero__title">Script not found</h1>
        <p className="CC__home-hero__lede">No userscript matches this URL.</p>
      </main>
    </ScriptPageShell>
  )
}

export default function ScriptLandingPage() {
  const { slug } = useParams()
  const script = getUserscriptBySlug(slug)
  const { copyCount, installCount, trackCopyClick, trackInstallClick } = useScriptEvents(
    script?.slug,
  )
  const fileUrl = script ? scriptFileUrl(script) : ''

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [slug])

  if (!script) return <ScriptNotFound />

  const statsReady = copyCount != null || installCount != null

  return (
    <ScriptPageShell>
      <PageSEO
        title={`${script.name} — Userscript | Coded Citadel`}
        description={script.description || `Install or copy the ${script.name} userscript.`}
        canonicalPath={scriptPath(script.slug)}
      />
      <main>
        <section className="CC__home-hero" aria-label={script.name}>
          <div className="CC__home-hero__inner CC__container CC__scripts-hero">
            <div className="CC__scripts-hero__copy">
              <Link to={scriptsIndexPath()} className="CC__scripts-back">
                All scripts
              </Link>
              <div className="CC__hero__tag">
                <span className="CC__hero__tag-dot" aria-hidden="true" />
                <span className="CC__hero__tag-text">
                  {script.hosts[0] || 'Userscript'}
                  {script.version ? ` · v${script.version}` : ''}
                </span>
              </div>
              <h1 className="CC__home-hero__title">{script.name}</h1>
              {script.description ? (
                <p className="CC__home-hero__lede">{script.description}</p>
              ) : null}
              {statsReady && (copyCount >= 10 || installCount >= 10) ? (
                <p className="CC__scripts-card__stats">
                  {[
                    copyCount >= 10 ? `${formatScriptStat(copyCount)} copies` : null,
                    installCount >= 10 ? `${formatScriptStat(installCount)} installs` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              ) : null}
              <ScriptActions
                fileUrl={fileUrl}
                howto={script.howto}
                trackCopyClick={trackCopyClick}
                trackInstallClick={trackInstallClick}
                size="page"
              />
            </div>
            {script.video ? (
              <div className="CC__scripts-hero__media CC__home-featured__card-media">
                <ScriptPreviewVideo video={script.video} title={script.name} />
              </div>
            ) : null}
          </div>
        </section>

        <HomeExtensionsSection showPopular={false} scrollOnPageChange={false} />
      </main>
    </ScriptPageShell>
  )
}
