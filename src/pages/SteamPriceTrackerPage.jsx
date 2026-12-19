import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'
import PageSEO from '../components/PageSEO'
import AlertForm from '../components/steamPriceTracker/AlertForm'
import SptAccountMenu from '../components/steamPriceTracker/SptAccountMenu'
import SptCheckoutModal from '../components/steamPriceTracker/SptCheckoutModal'
import SptPlansPickerModal from '../components/steamPriceTracker/SptPlansPickerModal'
import { formatUsd, maxYearlySavePercent, SPT_PLANS, yearlyDiscountPercent } from '../components/steamPriceTracker/sptPlans'
import { useSptCheckout } from '../components/steamPriceTracker/useSptCheckout'
import TrackedList from '../components/steamPriceTracker/TrackedList'
import { ContactSection } from './ContactPage'
import { SITE_URL } from '../utils/seo'
import { mergeSptAccountView, planCardAction } from '../lib/sptAccountView'
import {
  clearStoredEmail,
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

function loadSptBilling() {
  return import('../lib/steamPriceTrackerBilling')
}

const TITLE = 'Steam Price Tracker - email alerts for Steam deals | Coded Citadel'
const DESC =
  'Watch one Steam game and get an email when the price drops or a sale hits your target discount. Free, no account.'

function BillingSwitch({ billing, onChange }) {
  return (
    <div className="CC__spt-billing" role="group" aria-label="Billing period">
      <button
        type="button"
        className={`CC__spt-billing__label${billing === 'monthly' ? ' CC__spt-billing__label--on' : ''}`}
        aria-pressed={billing === 'monthly'}
        onClick={() => onChange('monthly')}
      >
        Monthly
      </button>
      <button
        type="button"
        className={`CC__spt-billing__switch${billing === 'yearly' ? ' CC__spt-billing__switch--yearly' : ''}`}
        role="switch"
        aria-checked={billing === 'yearly'}
        aria-label="Yearly billing"
        onClick={() => onChange(billing === 'yearly' ? 'monthly' : 'yearly')}
      >
        <span className="CC__spt-billing__knob" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={`CC__spt-billing__label${billing === 'yearly' ? ' CC__spt-billing__label--on' : ''}`}
        aria-pressed={billing === 'yearly'}
        onClick={() => onChange('yearly')}
      >
        Yearly
        <span className="CC__spt-billing__save">Save up to {maxYearlySavePercent()}%</span>
      </button>
    </div>
  )
}

function openSptManageBilling(setBillingNotice) {
  return async () => {
    try {
      const billing = await loadSptBilling()
      window.location.assign(await billing.openSteamBillingPortal())
    } catch (err) {
      setBillingNotice?.(err instanceof Error ? err.message : 'Could not open billing.')
    }
  }
}

function PlanPaidCta({ action, planId, account, onSubscribe, onManageBilling }) {
  if (action === 'manage_billing') {
    return (
      <button type="button" className="CC__btn CC__btn--outline" onClick={() => void onManageBilling?.()}>
        Manage billing
      </button>
    )
  }
  if (action === 'current_plan') {
    return (
      <button type="button" className="CC__btn CC__btn--outline" disabled>
        Current plan
      </button>
    )
  }
  if (action === 'included') {
    return (
      <button type="button" className="CC__btn CC__btn--outline" disabled>
        Included
      </button>
    )
  }
  const label = account?.plan === 'plus' && planId === 'pro' ? 'Upgrade' : 'Subscribe'
  return (
    <button type="button" className="CC__btn CC__btn--primary" onClick={() => onSubscribe(planId)}>
      {label}
    </button>
  )
}

function PaidPlanCards({ billing, onSubscribe, account, onManageBilling }) {
  const yearly = billing === 'yearly'
  const currentPlan = account?.isSubscribed ? account.plan : 'basic'
  return (
    <ul className="CC__spt-plans CC__spt-plans--modal">
      {SPT_PLANS.filter((plan) => plan.monthly > 0).map((plan) => {
        const save = yearly ? yearlyDiscountPercent(plan.monthly, plan.yearly) : 0
        const price = yearly ? formatUsd(plan.yearly) : formatUsd(plan.monthly)
        const period = yearly ? '/ year' : '/ month'
        const isCurrent = currentPlan === plan.id
        const action = planCardAction(plan.id, account)
        return (
          <li key={plan.id}>
            <article className={`CC__card CC__card--lift CC__spt-plan${plan.id === 'plus' ? ' CC__spt-plan--featured' : ''}`}>
              <div className="CC__spt-plan__top">
                <h3 className="CC__spt-plan__name">{plan.name}</h3>
                {save ? <span className="CC__badge">Save {save}%</span> : null}
                {isCurrent ? <span className="CC__badge">Your plan</span> : null}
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
              <PlanPaidCta
                action={action}
                planId={plan.id}
                account={account}
                onSubscribe={onSubscribe}
                onManageBilling={onManageBilling}
              />
            </article>
          </li>
        )
      })}
    </ul>
  )
}

function renderSptCheckoutModal(spt) {
  if (!spt.checkoutPlan) return null
  return (
    <SptCheckoutModal
      open
      plan={spt.checkoutPlan}
      phase={spt.checkoutPhase}
      planLabel={spt.planLabel}
      receiptEmail={spt.receiptEmail}
      manualLicense={spt.manualLicense}
      manualBusy={spt.manualBusy}
      manualError={spt.manualError}
      checkoutError={spt.checkoutError}
      checkoutButtonLabel={spt.checkoutButtonLabel}
      checkoutButtonPending={spt.checkoutButtonPending}
      onReceiptEmail={spt.setReceiptEmail}
      onManualLicense={spt.setManualLicense}
      onClose={spt.closeCheckout}
      onDone={spt.closeCheckout}
      onStartCheckout={spt.handleStartCheckout}
      onManualRedeem={spt.onManualRedeem}
    />
  )
}

function ToolMain() {
  const [savedEmail, setSavedEmail] = useState(() => getStoredEmail())
  const [stripeGrant, setStripeGrant] = useState(null)
  const [entitlement, setEntitlement] = useState(null)
  const [billingNotice, setBillingNotice] = useState('')
  const [params, setSearchParams] = useSearchParams()
  const account = useMemo(() => mergeSptAccountView(stripeGrant, entitlement), [stripeGrant, entitlement])
  const manageBilling = useMemo(() => openSptManageBilling(setBillingNotice), [])

  async function refreshEntitlement(email, force = false) {
    const addr = String(email || '').trim()
    if (!addr) {
      setEntitlement(null)
      return
    }
    const billing = await loadSptBilling()
    const ent = await billing.resolveSptEntitlement(addr, { force }).catch(() => null)
    setEntitlement(ent)
  }

  const sptCheckout = useSptCheckout({
    onUnlocked: (nextGrant) => {
      setStripeGrant(nextGrant)
      void refreshEntitlement(getStoredEmail(), true)
    },
    onNotice: setBillingNotice,
  })
  const { billing, setBilling, openPlan } = sptCheckout

  useEffect(() => {
    setSavedEmail(getStoredEmail())
    function onEmailChanged() {
      setSavedEmail(getStoredEmail())
    }
    window.addEventListener('spt-email-changed', onEmailChanged)
    return () => window.removeEventListener('spt-email-changed', onEmailChanged)
  }, [])

  useEffect(() => {
    let cancelled = false
    loadSptBilling()
      .then(async (billing) => {
        if (cancelled) return
        if (billing.hasBillingStorage()) {
          await billing.syncSteamLicense().catch(() => null)
        }
        if (!cancelled) setStripeGrant(billing.getStoredBillingGrant())
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    if (!savedEmail) {
      setEntitlement(null)
      return undefined
    }
    loadSptBilling()
      .then((billing) => billing.resolveSptEntitlement(savedEmail))
      .then((ent) => {
        if (!cancelled) setEntitlement(ent)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [savedEmail])

  useEffect(() => {
    function onStorage(e) {
      if (e.key === 'steamPriceTrackerEmail' || e.key === 'sptEntitlement' || !e.key) {
        const next = getStoredEmail()
        setSavedEmail(next)
        if (!next) setEntitlement(null)
      }
      if (
        e.key &&
        e.key !== 'sptBillingGrant' &&
        e.key !== 'sptBillingLicenseKey' &&
        e.key !== 'sptEntitlement' &&
        e.key !== 'steamPriceTrackerEmail'
      ) {
        return
      }
      loadSptBilling()
        .then((billing) => setStripeGrant(billing.getStoredBillingGrant()))
        .catch(() => {})
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    const cancelled = params.get('cancelled') === '1'
    const sessionId = (params.get('session_id') || '').trim()
    if (!cancelled && !sessionId) return undefined
    if (cancelled) {
      setBillingNotice('Checkout cancelled. You can pick a plan whenever you are ready.')
      const next = new URLSearchParams(params)
      next.delete('cancelled')
      next.delete('billing')
      setSearchParams(next, { replace: true })
      return undefined
    }
    let ignore = false
    loadSptBilling()
      .then((billing) => billing.fulfillSteamCheckout(sessionId))
      .then(async (data) => {
        if (ignore) return
        const billing = await loadSptBilling()
        if (data?.ok) {
          setStripeGrant(billing.getStoredBillingGrant())
          await refreshEntitlement(getStoredEmail(), true)
          setBillingNotice('You are subscribed. We tied this plan to your email and this browser.')
        } else {
          setBillingNotice('Payment is still processing. Refresh this page in a moment.')
        }
      })
      .catch(() => {
        if (!ignore) setBillingNotice('Could not confirm payment yet. Refresh this page in a moment.')
      })
    const next = new URLSearchParams(params)
    next.delete('session_id')
    next.delete('billing')
    setSearchParams(next, { replace: true })
    return () => {
      ignore = true
    }
  }, [params, setSearchParams])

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
            <SptAccountMenu
              email={savedEmail}
              account={account}
              onManageBilling={manageBilling}
              onAddEmail={() => {
                document.getElementById('spt-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                window.setTimeout(() => {
                  document.getElementById('spt-email')?.focus({ preventScroll: true })
                }, 400)
              }}
              onLogout={() => {
                clearStoredEmail()
                setStoredManageToken('')
                loadSptBilling()
                  .then((billing) => {
                    billing.clearSptEntitlementCache()
                    setSavedEmail('')
                    setEntitlement(null)
                  })
                  .catch(() => {
                    setSavedEmail('')
                    setEntitlement(null)
                  })
              }}
            />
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
                  <p className="CC__spt-how__sub">Search by name or paste your Steam's wishlist to start tracking.</p>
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
            <BillingSwitch billing={billing} onChange={setBilling} />
          </header>
          {billingNotice ? (
            <p className="CC__spt-toast" role="status">
              {billingNotice}
              <button type="button" className="CC__spt-toast-dismiss" onClick={() => setBillingNotice('')}>
                Close
              </button>
            </p>
          ) : null}
          <ul className="CC__spt-plans">
            {SPT_PLANS.map((plan) => {
              const yearly = billing === 'yearly'
              const paid = plan.monthly > 0
              const save = yearly && paid ? yearlyDiscountPercent(plan.monthly, plan.yearly) : 0
              const price = !paid ? 'Free' : yearly ? formatUsd(plan.yearly) : formatUsd(plan.monthly)
              const period = !paid ? 'forever' : yearly ? '/ year' : '/ month'
              const currentPlan = account.isSubscribed ? account.plan : 'basic'
              const isCurrent = currentPlan === plan.id
              const action = planCardAction(plan.id, account)
              return (
                <li key={plan.id}>
                  <article className={`CC__card CC__card--lift CC__spt-plan${plan.id === 'plus' ? ' CC__spt-plan--featured' : ''}`}>
                    <div className="CC__spt-plan__top">
                      <h3 className="CC__spt-plan__name">{plan.name}</h3>
                      {save ? <span className="CC__badge">Save {save}%</span> : null}
                      {isCurrent && paid ? <span className="CC__badge">Your plan</span> : null}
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
                    {action === 'get_started' ? (
                      <a className="CC__btn CC__btn--primary" href="#spt-form">
                        Get started
                      </a>
                    ) : (
                      <PlanPaidCta
                        action={action}
                        planId={plan.id}
                        account={account}
                        onSubscribe={openPlan}
                        onManageBilling={manageBilling}
                      />
                    )}
                  </article>
                </li>
              )
            })}
          </ul>
          {renderSptCheckoutModal(sptCheckout)}
          <div className="CC__spt-contact">
            <ContactSection
              idPrefix="spt-contact"
              headingLevel={2}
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
    setData(null)
    setMessage('')
    listAlerts(token)
      .then((next) => {
        setData(next)
        if (next?.email) setStoredEmail(next.email)
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : ''
        const invalid = /invalid link|missing token/i.test(msg)
        if (invalid) {
          setStoredManageToken('')
          setToken('')
          setData(null)
          setMessage('That link is invalid. Request a new one.')
          return
        }
        setData({ alerts: [], email: getStoredEmail() || '' })
        setMessage(msg || 'Could not load your alerts. Try again in a moment.')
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

function ThanksMain() {
  const [params] = useSearchParams()
  const sessionId = (params.get('session_id') || '').trim()
  const [phase, setPhase] = useState(sessionId ? 'loading' : 'invalid')
  const [licenseKey, setLicenseKey] = useState('')
  const [copyLabel, setCopyLabel] = useState('Copy key')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!sessionId) return undefined
    let ignore = false
    loadSptBilling()
      .then((billing) => billing.fulfillSteamCheckout(sessionId))
      .then(async (data) => {
        if (ignore) return
        const billing = await loadSptBilling()
        const key = data?.licenseKey || billing.getStoredLicenseKey()
        setLicenseKey(key)
        if (data?.ok && key) {
          await billing.redeemSteamLicense(key, getStoredEmail()).catch(() => null)
          setPhase('ready')
        } else {
          setPhase('error')
          setError('Payment is still processing. Refresh this page in a moment.')
        }
      })
      .catch(() => {
        if (!ignore) {
          setPhase('error')
          setError('Could not load your license yet. Refresh this page in a moment.')
        }
      })
    return () => {
      ignore = true
    }
  }, [sessionId])

  async function copyKey() {
    if (!licenseKey) return
    try {
      await navigator.clipboard.writeText(licenseKey)
      setCopyLabel('Copied')
      window.setTimeout(() => setCopyLabel('Copy key'), 2000)
    } catch {
      setCopyLabel('Copy failed')
    }
  }

  return (
    <main className="CC__spt-page">
      <section className="CC__spt-shell CC__spt-manage">
        <div className="CC__container">
          <h1 className="CC__spt-title">Thank you</h1>
          {phase === 'loading' ? <p className="CC__spt-hint">Loading your license key…</p> : null}
          {phase === 'invalid' ? <p className="CC__spt-hint">This thank-you link is missing a checkout session.</p> : null}
          {phase === 'error' ? <p className="CC__spt-hint">{error}</p> : null}
          {phase === 'ready' ? (
            <>
              <p>Your paid plan is unlocked with this license key. Paste it if you switch computers or clear this browser.</p>
              <p className="CC__spt-license-note">Please make sure to save your license key somewhere safe.</p>
              <p className="CC__spt-license-key">{licenseKey}</p>
              <div className="CC__spt-checkout__actions">
                <button type="button" className="CC__btn CC__btn--primary" onClick={copyKey}>
                  {copyLabel}
                </button>
                <Link className="CC__btn CC__btn--outline" to="/tools/steam-price-tracker">
                  Back to tracker
                </Link>
              </div>
            </>
          ) : null}
        </div>
      </section>
    </main>
  )
}

function LicenseMain() {
  const [key, setKey] = useState('')
  const [email, setEmail] = useState(() => getStoredEmail())
  const [stripeGrant, setStripeGrant] = useState(null)
  const [entitlement, setEntitlement] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [copyLabel, setCopyLabel] = useState('Copy key')
  const [hasLicense, setHasLicense] = useState(false)
  const [plansOpen, setPlansOpen] = useState(false)
  const account = useMemo(() => mergeSptAccountView(stripeGrant, entitlement), [stripeGrant, entitlement])
  const manageBilling = useMemo(() => openSptManageBilling(() => {}), [])
  const sptCheckout = useSptCheckout({
    onUnlocked: (grant) => {
      const nextKey = grant?.licenseKey || ''
      if (nextKey) setKey(nextKey)
      setStripeGrant(grant)
      setHasLicense(Boolean(nextKey || grant?.isSubscribed))
      setMessage(`${grant?.plan === 'pro' ? 'Pro' : 'Plus'} is active on this browser.`)
      const addr = getStoredEmail()
      if (addr) {
        loadSptBilling()
          .then((b) => b.resolveSptEntitlement(addr, { force: true }))
          .then(setEntitlement)
          .catch(() => {})
      }
    },
  })
  const { billing, setBilling, openPlan } = sptCheckout

  useEffect(() => {
    let ignore = false
    loadSptBilling()
      .then((sptBilling) => {
        if (ignore) return
        const stored = sptBilling.getStoredLicenseKey()
        if (stored) setKey(stored)
        const grant = sptBilling.getStoredBillingGrant()
        setStripeGrant(grant)
        setHasLicense(Boolean(stored || grant?.isSubscribed))
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    const addr = String(email || '').trim()
    if (!addr) {
      setEntitlement(null)
      return undefined
    }
    let cancelled = false
    loadSptBilling()
      .then((b) => b.resolveSptEntitlement(addr))
      .then((ent) => {
        if (!cancelled) setEntitlement(ent)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [email])

  async function copyKey() {
    if (!key) return
    try {
      await navigator.clipboard.writeText(key)
      setCopyLabel('Copied')
      window.setTimeout(() => setCopyLabel('Copy key'), 2000)
    } catch {
      setCopyLabel('Copy failed')
    }
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const billing = await loadSptBilling()
      const data = await billing.redeemSteamLicense(key, email)
      const addr = String(email || '').trim().toLowerCase()
      if (addr) setStoredEmail(addr)
      setStripeGrant(billing.getStoredBillingGrant())
      if (addr) {
        const ent = await billing.resolveSptEntitlement(addr, { force: true }).catch(() => null)
        if (ent) setEntitlement(ent)
      }
      setHasLicense(true)
      setMessage(`${data.plan === 'pro' ? 'Pro' : 'Plus'} is active on this browser.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not use that license.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="CC__spt-page">
      <section className="CC__spt-shell CC__spt-manage">
        <div className="CC__container">
          <Link className="CC__spt-back" to="/tools/steam-price-tracker">
            ← Back to tracker
          </Link>
          <h1 className="CC__spt-title">My license</h1>
          <p className="CC__spt-manage-sub">
            Your SPT license key stays on this page. Keep it handy if you switch computers. You can
            also attach it to the email you use for alerts.
          </p>
          {key ? <p className="CC__spt-license-key">{key}</p> : null}
          {key ? (
            <button type="button" className="CC__btn CC__btn--outline" onClick={copyKey}>
              {copyLabel}
            </button>
          ) : null}
          {!hasLicense ? (
            <div className="CC__spt-license-buy">
              <p className="CC__spt-manage-sub">Don’t have a key yet? Buy Plus or Pro in about a minute.</p>
              <button type="button" className="CC__btn CC__btn--primary" onClick={() => setPlansOpen(true)}>
                Buy a license
              </button>
            </div>
          ) : null}
          {plansOpen ? (
            <SptPlansPickerModal
              onClose={() => setPlansOpen(false)}
              billingSwitch={<BillingSwitch billing={billing} onChange={setBilling} />}
              planCards={
                <PaidPlanCards
                  billing={billing}
                  account={account}
                  onManageBilling={manageBilling}
                  onSubscribe={(planId) => {
                    setPlansOpen(false)
                    openPlan(planId)
                  }}
                />
              }
            />
          ) : null}
          {renderSptCheckoutModal(sptCheckout)}
          <form className="CC__spt-gate" onSubmit={onSubmit}>
            <label className="CC__spt-hint" htmlFor="spt-license-key">
              License key
            </label>
            <input
              id="spt-license-key"
              className="CC__input"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="SPT-…"
              autoComplete="off"
              spellCheck={false}
              required
            />
            <label className="CC__spt-hint" htmlFor="spt-license-email">
              Alert email (optional)
            </label>
            <input
              id="spt-license-email"
              className="CC__input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="The email you use for alerts"
            />
            <button className="CC__btn CC__btn--primary" type="submit" disabled={busy}>
              {busy ? 'Checking…' : 'Use this license'}
            </button>
            {error ? <p className="CC__spt-checkout__error">{error}</p> : null}
            {message ? <p className="CC__spt-hint">{message}</p> : null}
          </form>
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
      {view === 'thanks' ? <ThanksMain /> : null}
      {view === 'license' ? <LicenseMain /> : null}
      {view === 'tool' ? <ToolMain /> : null}
      <SiteFooter />
    </>
  )
}
