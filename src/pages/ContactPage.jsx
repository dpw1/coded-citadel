import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import ContactForm from '../components/ContactForm'
import PageSEO from '../components/PageSEO'
import '../App.css'
import './PrivacyPolicyPage.css'

export function ContactSection({
  idPrefix = 'contact',
  intro = 'Questions, feedback, or anything else - send a message and I’ll get back to you.',
  messagePlaceholder = 'What’s on your mind?',
  headingLevel = 1,
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h1'
  return (
    <>
      <header>
        <p className="CC__section-eyebrow">Contact</p>
        <Heading className="CC__privacy-page__title">Get in touch</Heading>
        <p className="CC__privacy-page__meta">{intro}</p>
      </header>

      <div className="CC__privacy__body">
        <ContactForm idPrefix={idPrefix} messagePlaceholder={messagePlaceholder} />
      </div>
    </>
  )
}

export default function ContactPage() {
  return (
    <>
      <PageSEO
        title="Contact — Coded Citadel"
        description="Get in touch about freelance work, Chrome extension MVPs, or Shopify builds."
        canonicalPath="/contact"
      />
      <SiteHeader />
      <main className="CC__privacy-page">
        <div className="CC__container CC__privacy-page__inner">
          <ContactSection idPrefix="contact-page" />
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
