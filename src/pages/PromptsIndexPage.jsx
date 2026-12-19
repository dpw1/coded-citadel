import { useMemo, useState } from 'react'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import PageSEO from '../components/PageSEO'
import PromptHowToModal from '../components/prompts/PromptHowToModal'
import PromptCard from '../components/prompts/PromptCard'
import { getAllPrompts, promptFileUrl, promptsIndexPath } from '../utils/prompts'
import '../App.css'
import './HomePage.css'
import '../components/home/HomeExtensionShowcase.css'
import './ScriptsPage.css'
import './PromptsPage.css'

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Prompts to use with AI - Coded Citadel',
  description: 'Copy-paste prompts for ChatGPT, Claude, and other AI tools from Coded Citadel.',
  url: 'https://codedcitadel.com/prompts',
}

export default function PromptsIndexPage() {
  const prompts = useMemo(() => getAllPrompts(), [])
  const [howToOpen, setHowToOpen] = useState(false)

  return (
    <div className="CC__home">
      <PageSEO
        title="Prompts to use with AI | Coded Citadel"
        description="Copy-paste prompts for ChatGPT, Claude, and other AI tools. Download the .txt if you want a shareable file."
        canonicalPath={promptsIndexPath()}
        jsonLd={JSON_LD}
      />
      <SiteHeader />
      <main>
        <section className="CC__home-hero" aria-label="Prompts">
          <div className="CC__home-hero__inner CC__container">
            <div className="CC__hero__tag">
              <span className="CC__hero__tag-dot" aria-hidden="true" />
              <span className="CC__hero__tag-text">Copy and paste.</span>
            </div>
            <h1 className="CC__home-hero__title">Prompts to use with AI</h1>
            <p className="CC__home-hero__lede">
              Copy a prompt, paste it into any AI, then follow the steps. You can also download the
              .txt file if you want a link to share.
            </p>
            <div className="CC__home-hero__actions">
              <a href="#prompts" className="CC__btn CC__btn--primary CC__home-hero__btn">
                Browse prompts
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

        <PromptHowToModal open={howToOpen} onClose={() => setHowToOpen(false)} />

        <section
          id="prompts"
          className="CC__home-extensions CC__home-extensions--catalog CC__home-featured CC__home-section CC__container"
          aria-label="All prompts"
        >
          <h2 className="CC__home-featured__subsection-title">All prompts</h2>
          <div className="CC__home-extensions__grid" role="list">
            {prompts.length === 0 ? (
              <p className="CC__home-featured__empty">No prompts yet.</p>
            ) : (
              prompts.map((prompt) => (
                <PromptCard key={prompt.slug} prompt={prompt} fileUrl={promptFileUrl(prompt)} />
              ))
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
