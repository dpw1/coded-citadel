import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import PageSEO from '../components/PageSEO'
import AlertForm from '../components/steamPriceTracker/AlertForm'
import TrackedList from '../components/steamPriceTracker/TrackedList'
import { ContactSection } from './ContactPage'
import { SITE_URL } from '../utils/seo'
import {
  deleteAlert,
  getStoredEmail,
  getStoredManageToken,
  listAlerts,
  rearmAlert,
  requestManageLink,
  setStoredEmail,
  setStoredManageToken,
  updateAlert,
} from '../lib/steamPriceTrackerApi'
import '../App.css'
import './PrivacyPolicyPage.css'
import './SteamPriceTrackerPage.css'

const TITLE = 'Steam Price Tracker - email alerts for Steam deals | Coded Citadel'
const DESC =
  'Watch one Steam game and get an email when the price drops or a sale hits your target discount. Free, no account.'

const SPT_PLANS = [
  {
    id: 'basic',
    name: 'Basic',
    games: 1,
    monthly: 0,
    yearly: 0,
    pros: ['Watch 1 game', 'Unlimited alerts', 'Free forever'],
  },
  {
    id: 'plus',
    name: 'Plus',
    games: 50,
    monthly: 2.99,
    yearly: 19.99,
    pros: ['Watch 50 games', 'Unlimited alerts', 'Everything in Basic'],
  },
  {
    id: 'pro',
    name: 'Pro',
    games: 1000,
    monthly: 4.99,
    yearly: 24.99,
    pros: ['Watch 1000 games', 'Unlimited alerts', 'Everything in Plus'],
  },
]

function yearlyDiscountPercent(monthly, yearly) {
  if (!monthly || !yearly) return 0
  return Math.round((1 - yearly / (monthly * 12)) * 100)
}

function formatUsd(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

function ToolMain() {
  const [savedEmail, setSavedEmail] = useState(() => getStoredEmail())
  const [billing, setBilling] = useState('yearly')

  useEffect(() => {
    setSavedEmail(getStoredEmail())
  }, [])

  return (
    <main className="CC__spt-page">
      <section className="CC__spt-shell CC__spt-hero">
        <div className="CC__spt-hero-gradient" aria-hidden="true" />
        <div className="CC__container CC__spt-hero-inner">
          <div className="CC__spt-hero-top">
            <div className="CC__hero__tag CC__spt-hero-tag">
              <span className="CC__hero__tag-dot" aria-hidden="true" />
              <span className="CC__hero__tag-text">No login required, privacy-friendly.</span>
            </div>
            <h1 className="CC__spt-title">Steam price tracker</h1>
            <Link className="CC__spt-manage-link" to="/tools/steam-price-tracker/alerts">
              My alerts
              {savedEmail ? <span className="CC__spt-manage-link-email">{savedEmail}</span> : null}
            </Link>
            <p className="CC__spt-intro">
              Receive an email when a steam game hits a specific price or goes on sale.
            </p>
          </div>
          <div id="spt-form">
            <AlertForm />
          </div>
          <header className="CC__spt-block-head">
            <h2 className="CC__spt-block-title">How does it work?</h2>
            <p className="CC__spt-block-sub">
              Pick a game, add your email, then wait for the sale alert.
            </p>
          </header>
          <ul className="CC__spt-how">
            <li>
              <article className="CC__card CC__card--lift">
                <div className="CC__spt-how__media">
                  <img src="/steam-price-tracker/how-select.jpg?v=2" alt="" />
                </div>
                <div className="CC__spt-how__body">
                  <h3 className="CC__spt-how__title">Select your Steam game</h3>
                  <p className="CC__spt-how__sub">Search by name or paste a Steam URL to start tracking.</p>
                </div>
              </article>
            </li>
            <li>
              <article className="CC__card CC__card--lift">
                <div className="CC__spt-how__media">
                  <img src="/steam-price-tracker/how-email.jpg?v=2" alt="" />
                </div>
                <div className="CC__spt-how__body">
                  <h3 className="CC__spt-how__title">No account or login</h3>
                  <p className="CC__spt-how__sub">Add your email only. We never ask you to create an account.</p>
                </div>
              </article>
            </li>
            <li>
              <article className="CC__card CC__card--lift">
                <div className="CC__spt-how__media">
                  <img src="/steam-price-tracker/how-relax.jpg?v=4" alt="" />
                </div>
                <div className="CC__spt-how__body">
                  <h3 className="CC__spt-how__title">Relax until it drops</h3>
                  <p className="CC__spt-how__sub">We’ll email you when it hits your price or lower.</p>
                </div>
              </article>
            </li>
          </ul>
          <header className="CC__spt-block-head CC__spt-block-head--pricing">
            <h2 className="CC__spt-block-title">Pricing</h2>
            <p className="CC__spt-block-sub">For the price of 1 game per year, you can get many more.</p>
            <div className="CC__spt-billing" role="group" aria-label="Billing period">
              <button
                type="button"
                className={`CC__spt-billing__label${billing === 'monthly' ? ' CC__spt-billing__label--on' : ''}`}
                aria-pressed={billing === 'monthly'}
                onClick={() => setBilling('monthly')}
              >
                Monthly
              </button>
              <button
                type="button"
                className={`CC__spt-billing__switch${billing === 'yearly' ? ' CC__spt-billing__switch--yearly' : ''}`}
                role="switch"
                aria-checked={billing === 'yearly'}
                aria-label="Yearly billing"
                onClick={() => setBilling((current) => (current === 'yearly' ? 'monthly' : 'yearly'))}
              >
                <span className="CC__spt-billing__knob" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`CC__spt-billing__label${billing === 'yearly' ? ' CC__spt-billing__label--on' : ''}`}
                aria-pressed={billing === 'yearly'}
                onClick={() => setBilling('yearly')}
              >
                Yearly
                <span className="CC__spt-billing__save">Save up to 58%</span>
              </button>
            </div>
          </header>
          <ul className="CC__spt-plans">
            {SPT_PLANS.map((plan) => {
              const yearly = billing === 'yearly'
              const paid = plan.monthly > 0
              const save = yearly && paid ? yearlyDiscountPercent(plan.monthly, plan.yearly) : 0
              const price = !paid ? 'Free' : yearly ? formatUsd(plan.yearly) : formatUsd(plan.monthly)
              const period = !paid ? 'forever' : yearly ? '/ year' : '/ month'
              return (
                <li key={plan.id}>
                  <article className={`CC__card CC__card--lift CC__spt-plan${plan.id === 'plus' ? ' CC__spt-plan--featured' : ''}`}>
                    <div className="CC__spt-plan__top">
                      <h3 className="CC__spt-plan__name">{plan.name}</h3>
                      {save ? <span className="CC__badge">Save {save}%</span> : null}
                    </div>
                    <p className="CC__spt-plan__price">
                      <span>{price}</span>
                      <small>{period}</small>
                    </p>
                    <ul className="CC__spt-plan__pros">
                      {plan.pros.map((pro) => (
                        <li key={pro}>{pro}</li>
                      ))}
                    </ul>
                    <a className="CC__btn CC__btn--primary" href="#spt-form">
                      Get started
                    </a>
                  </article>
                </li>
              )
            })}
          </ul>
          <div className="CC__spt-contact">
            <ContactSection
              idPrefix="spt-contact"
              intro="Questions about Steam Price Tracker? Send a message and I’ll get back to you."
              messagePlaceholder="Ask about alerts, billing, or Steam Price Tracker."
            />
          </div>
        </div>
      </section>
    </main>
  )
}

function AlertsMain() {
  const [params, setSearchParams] = useSearchParams()
  const tokenFromUrl = params.get('token') || ''
  const editId = params.get('edit') || ''
  const unsubscribed = params.get('unsubscribed') === '1'
  const [email, setEmail] = useState('')
  const [token, setToken] = useState(() => tokenFromUrl || getStoredManageToken())
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')
  const [toast, setToast] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    if (tokenFromUrl) {
      setStoredManageToken(tokenFromUrl)
      setToken(tokenFromUrl)
    }
  }, [tokenFromUrl])

  useEffect(() => {
    if (params.get('success') !== 'true') return
    const game = params.get('game') || 'this game'
    const count = Number(params.get('count') || '1')
    setToast(
      count > 1
        ? `Now watching ${count} games. We’ll email you when a price hits your target.`
        : `Now watching ${game}. We’ll email you when it hits your target.`,
    )
    const next = new URLSearchParams(params)
    next.delete('success')
    next.delete('game')
    next.delete('count')
    setSearchParams(next, { replace: true })
  }, [params, setSearchParams])

  useEffect(() => {
    if (!toast) return undefined
    const id = window.setTimeout(() => setToast(''), 8000)
    return () => window.clearTimeout(id)
  }, [toast])

  useEffect(() => {
    if (!token) return
    listAlerts(token)
      .then((next) => {
        setData(next)
        if (next?.email) setStoredEmail(next.email)
      })
      .catch(() => {
        setStoredManageToken('')
        setToken('')
        setMessage('That link is invalid. Request a new one.')
      })
  }, [token])

  async function sendLink(e) {
    e.preventDefault()
    setMessage('')
    await requestManageLink(email)
    setMessage('If that address has alerts, we’ve sent a link.')
  }

  return (
    <main className="CC__spt-page">
      <section className="CC__spt-shell CC__spt-manage">
        <div className="CC__container">
        <h1 className="CC__spt-title">Steam Price Tracker</h1>
        <p className="CC__spt-manage-sub">
          {data?.email || getStoredEmail()
            ? `View alerts you added to the email ‘${data?.email || getStoredEmail()}’`
            : 'View and edit alerts tied to your email.'}
        </p>
        {toast ? (
          <p className="CC__spt-toast" role="status">
            {toast}
            <button type="button" className="CC__spt-toast-dismiss" onClick={() => setToast('')}>
              Close
            </button>
          </p>
        ) : null}
        {unsubscribed ? (
          <p className="CC__spt-banner" role="status">
            You’re unsubscribed. All live alerts were removed.
          </p>
        ) : null}
        {!token ? (
          <form className="CC__spt-gate" onSubmit={sendLink}>
            <p className="CC__spt-hint">We’ll email a private link to view and edit your alerts.</p>
            <input
              id="spt-manage-email"
              className="CC__input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              aria-label="Email"
            />
            <button className="CC__btn CC__btn--primary" type="submit">
              Email me a link
            </button>
            {message ? <p className="CC__spt-hint">{message}</p> : null}
          </form>
        ) : (
          <>
            <div className="CC__spt-manage-bar">
              <div className="CC__spt-manage-bar-actions">
                <Link className="CC__btn CC__btn--primary" to="/tools/steam-price-tracker">
                  Add alert
                </Link>
                <button
                  type="button"
                  className="CC__btn CC__btn--outline"
                  onClick={() => {
                    setStoredManageToken('')
                    setToken('')
                    setData(null)
                  }}
                >
                  Sign out
                </button>
              </div>
            </div>
            <TrackedList
              alerts={data?.alerts}
              loading={data === null}
              initialEdit={editId}
              busyId={busyId}
              onDelete={async (id) => {
                setBusyId(id)
                await deleteAlert(id, token)
                setData(await listAlerts(token))
                setBusyId('')
              }}
              onUpdate={async (id, body) => {
                setBusyId(id)
                await updateAlert(id, token, body)
                setData(await listAlerts(token))
                setBusyId('')
              }}
              onRearm={async (id) => {
                setBusyId(id)
                const res = await rearmAlert(id, token)
                if (res.occupied) setMessage(res.message)
                setData(await listAlerts(token))
                setBusyId('')
              }}
            />
            {message ? <p className="CC__spt-hint">{message}</p> : null}
          </>
        )}
        </div>
      </section>
    </main>
  )
}

function ConfirmedMain() {
  const [params] = useSearchParams()
  const ok = params.get('ok') !== '0'
  return (
    <main className="CC__spt-page">
      <section className="CC__spt-shell CC__spt-manage">
        <div className="CC__container">
        <h1 className="CC__spt-title">{ok ? 'Alert confirmed' : 'Link expired'}</h1>
        <p>
          {ok
            ? 'We’ll email you when the game hits your target. That’s the only other email you’ll get from this tool.'
            : 'That confirmation link is invalid or expired. Create the alert again.'}
        </p>
        <p>
          <Link className="CC__btn CC__btn--primary" to="/tools/steam-price-tracker/alerts">
            My alerts
          </Link>
        </p>
        </div>
      </section>
    </main>
  )
}

export default function SteamPriceTrackerPage({ view = 'tool' }) {
  const location = useLocation()
  if (location.pathname === '/tools/steam-price-tracker/manage') {
    return <Navigate to={`/tools/steam-price-tracker/alerts${location.search}`} replace />
  }

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Steam Price Tracker',
      url: `${SITE_URL}/tools/steam-price-tracker`,
      description: DESC,
      applicationCategory: 'UtilitiesApplication',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  ]

  return (
    <>
      <PageSEO
        title={TITLE}
        description={DESC}
        socialDescription={DESC}
        canonicalPath="/tools/steam-price-tracker"
        jsonLd={jsonLd}
      />
      <SiteHeader />
      {view === 'alerts' ? <AlertsMain /> : null}
      {view === 'confirmed' ? <ConfirmedMain /> : null}
      {view === 'tool' ? <ToolMain /> : null}
      <SiteFooter />
    </>
  )
}
