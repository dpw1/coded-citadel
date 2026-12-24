import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CODED_CITADEL_INSTAGRAM_URL } from '../constants/socialUrls'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
// import AppsGridSection from '../components/AppsGridSection'
import CyberCorners from '../components/CyberCorners'
import HomePageSEO from '../components/HomePageSEO'
import HomeHeroSection from '../components/home/HomeHeroSection'
import HomeExtensionsSection from '../components/home/HomeExtensionsSection'
import HomeInstagramReelsSection from '../components/home/HomeInstagramReelsSection'
import HomeWebToolsSection from '../components/home/HomeWebToolsSection'
import { scrollToSection } from '../utils/scroll'
import '../App.css'
import './ExtensionLandingPage.css'
import './HomePage.css'

export default function HomePage() {
  const [avatarError, setAvatarError] = useState(false)
  const location = useLocation()

  useEffect(() => {
    const sectionId =
      location.hash === '#about' || location.state?.scrollTo === 'about' ? 'about' : null
    if (!sectionId) return undefined

    const timer = window.setTimeout(() => {
      scrollToSection(sectionId, { updateHash: true })
    }, 50)

    return () => window.clearTimeout(timer)
  }, [location.hash, location.state])

  return (
    <div className="CC__home">
      <HomePageSEO />
      <SiteHeader />

      <HomeHeroSection />
      <HomeExtensionsSection />
      <HomeInstagramReelsSection />
      <HomeWebToolsSection />

      {/*
      <section className="CC__hero" aria-label="Hero – Building social media and ecom tools in public">
        … legacy photo hero (Senior Dev Building…) — hidden for new homepage layout
      </section>
      */}

      {/*
      <AppsGridSection sectionId="apps" showViewAllLink maxItems={6} />
      */}

      <section id="about" className="CC__about CC__container">
        <div className="CC__about-grid">
          <div className="CC__about-content">
            <p className="CC__section-eyebrow">About Me</p>
            <h2 className="CC__section-title">Welcome!</h2>
            <p className="CC__about-text">
              Hey! My name is Diego. I&apos;m a senior software engineer and computer scientist; I
              got my first job as a fullstack junior engineer way back in 2016, and published my
              very first Chrome extension to the web store back in 2019.
            </p>
            <video
              className="CC__about-video"
              src={`${import.meta.env.BASE_URL}home/about-chrome.mp4`}
              autoPlay
              loop
              muted
              playsInline
              aria-label="Chrome extensions preview"
            />
            <p className="CC__about-text">
              Nowadays I make videos on{' '}
              <a
                href={CODED_CITADEL_INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Instagram
              </a>{' '}
              and build Chrome extensions to help people using social media (as a creator or enjoyer)
              have a better time.
            </p>
            <p className="CC__about-text">
              If you&apos;re interested in hiring me, check{' '}
              <Link to="/work">my portfolio</Link>; I&apos;m also available for business
              conversations at{' '}
              <a href="mailto:CodedCitadel@gmail.com">CodedCitadel@gmail.com</a>.
            </p>
            <p className="CC__about-text">Thanks!</p>
          </div>
          <div
            className={`CC__about-image-frame CC__cyber-accent${avatarError ? ' CC__about-image-frame--empty' : ''}`}
          >
            <CyberCorners />
            {!avatarError ? (
              <img
                src={`${import.meta.env.BASE_URL}avatar-citadel.jpg`}
                alt="Diego - Coded Citadel"
                onError={() => setAvatarError(true)}
              />
            ) : (
              <span>Add portrait as public/avatar-citadel.jpg</span>
            )}
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
