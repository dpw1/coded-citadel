import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import PageSEO from '../components/PageSEO'
import HomeExtensionsSection from '../components/home/HomeExtensionsSection'
import PromptActions from '../components/prompts/PromptActions'
import { useUserscriptSource } from '../hooks/useUserscriptSource'
import { getPromptBySlug, promptFileUrl, promptPath, promptsIndexPath } from '../utils/prompts'
import '../App.css'
import './HomePage.css'
import '../components/home/HomeExtensionShowcase.css'
import './ScriptsPage.css'
import './PromptsPage.css'

function PromptPageShell({ children }) {
  return (
    <div className="CC__home">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  )
}

function PromptNotFound() {
  return (
    <PromptPageShell>
      <PageSEO
        title="Prompt not found - Coded Citadel"
        description="No prompt matches this URL."
        canonicalPath={promptsIndexPath()}
        robots="noindex, follow"
      />
      <main className="CC__container CC__scripts-missing">
        <Link to={promptsIndexPath()} className="CC__scripts-back">
          All prompts
        </Link>
        <h1 className="CC__home-hero__title">Prompt not found</h1>
        <p className="CC__home-hero__lede">No prompt matches this URL.</p>
      </main>
    </PromptPageShell>
  )
}

export default function PromptLandingPage() {
  const { slug } = useParams()
  const prompt = getPromptBySlug(slug)
  const fileUrl = prompt ? promptFileUrl(prompt) : ''
  const { source, status } = useUserscriptSource(fileUrl)

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [slug])

  if (!prompt) return <PromptNotFound />

  return (
    <PromptPageShell>
      <PageSEO
        title={`${prompt.title} - Prompt | Coded Citadel`}
        description={prompt.subtitle || `Copy the ${prompt.title} prompt.`}
        canonicalPath={promptPath(prompt.slug)}
      />
      <main>
        <section className="CC__home-hero" aria-label={prompt.title}>
          <div className="CC__home-hero__inner CC__container">
            <Link to={promptsIndexPath()} className="CC__scripts-back">
              All prompts
            </Link>
            <div className="CC__hero__tag">
              <span className="CC__hero__tag-dot" aria-hidden="true" />
              <span className="CC__hero__tag-text">Prompt</span>
            </div>
            <h1 className="CC__home-hero__title">{prompt.title}</h1>
            {prompt.subtitle ? <p className="CC__home-hero__lede">{prompt.subtitle}</p> : null}
            <PromptActions fileUrl={fileUrl} youtube={prompt.youtube} size="page" />
          </div>
        </section>

        <section className="CC__container CC__prompts-preview CC__home-section" aria-label="Prompt text">
          <h2 className="CC__home-featured__subsection-title">Prompt</h2>
          <pre className="CC__scripts-code CC__prompts-code">
            <code>{status === 'loading' && !source ? 'Loading…' : source}</code>
          </pre>
        </section>

        <HomeExtensionsSection showPopular={false} scrollOnPageChange={false} />
      </main>
    </PromptPageShell>
  )
}
