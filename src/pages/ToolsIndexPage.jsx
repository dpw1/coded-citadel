import { Link } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import PageSEO from '../components/PageSEO'
import { getHomeTools } from '../utils/homeTools'
import { SITE_URL } from '../utils/seo'
import '../App.css'
import './HomePage.css'
import '../components/home/HomeExtensionShowcase.css'
import './SteamPriceTrackerPage.css'

export default function ToolsIndexPage() {
  const tools = getHomeTools().filter((t) => !t.comingSoon)
  return (
    <>
      <PageSEO
        title="Web tools — Coded Citadel"
        description="Browser tools from Coded Citadel: reverse image search, Steam price alerts, userscripts, and prompts."
        canonicalPath="/tools"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Tools — Coded Citadel',
          url: `${SITE_URL}/tools`,
        }}
      />
      <SiteHeader />
      <main className="CC__spt-page">
        <section className="CC__container">
          <p className="CC__section-eyebrow">Tools</p>
          <h1 className="CC__spt-title">Web tools</h1>
          <p className="CC__spt-intro">Use them in the browser. No install required unless you want it.</p>
          <div className="CC__home-featured__grid" role="list">
            {tools.map((tool) => (
              <article key={tool.path} className="CC__card" role="listitem">
                <h2>{tool.title}</h2>
                <p>{tool.description}</p>
                <Link className="CC__btn CC__btn--primary" to={tool.path}>
                  Open
                </Link>
              </article>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
