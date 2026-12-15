import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import PageSEO from '../components/PageSEO'
import AlertForm from '../components/steamPriceTracker/AlertForm'
import TrackedList from '../components/steamPriceTracker/TrackedList'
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
import './SteamPriceTrackerPage.css'

const TITLE = 'Steam Price Tracker - email alerts for Steam deals | Coded Citadel'
const DESC =
  'Watch one Steam game and get an email when the price drops or a sale hits your target discount. Free, no account.'

function ToolMain() {
  const [savedEmail, setSavedEmail] = useState(() => getStoredEmail())

  useEffect(() => {
    setSavedEmail(getStoredEmail())
  }, [])

  return (
    <main className="CC__spt-page">
      <section className="CC__spt-shell CC__spt-hero">
        <div className="CC__spt-hero-gradient" aria-hidden="true" />
        <div className="CC__container CC__spt-hero-inner">
          <div className="CC__spt-hero-top">
            <h1 className="CC__spt-title">Steam price tracker</h1>
            <Link className="CC__spt-manage-link" to="/tools/steam-price-tracker/alerts">
              My alerts
              {savedEmail ? <span className="CC__spt-manage-link-email">{savedEmail}</span> : null}
            </Link>
            <p className="CC__spt-intro">Receive an email when a steam game hits a specific price!</p>
          </div>
          <AlertForm />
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
