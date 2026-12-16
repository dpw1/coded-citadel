import { useRef, useState } from 'react'
import { getStoredEmail } from '../../lib/steamPriceTrackerApi'
import { formatUsd, planCheckoutAmount } from './sptPlans'

function loadSptBilling() {
  return import('../../lib/steamPriceTrackerBilling')
}

function validReceiptEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim())
}

export function useSptCheckout({ onUnlocked, onNotice } = {}) {
  const [billing, setBilling] = useState('yearly')
  const [checkoutPlan, setCheckoutPlan] = useState('')
  const [checkoutPhase, setCheckoutPhase] = useState('idle')
  const [receiptEmail, setReceiptEmail] = useState(() => getStoredEmail())
  const [manualLicense, setManualLicense] = useState('')
  const [manualBusy, setManualBusy] = useState(false)
  const [manualError, setManualError] = useState('')
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [pendingCheckoutUrl, setPendingCheckoutUrl] = useState('')
  const checkoutTabRef = useRef(null)
  const checkoutSessionIdRef = useRef('')
  const pollStopRef = useRef(false)
  const onUnlockedRef = useRef(onUnlocked)
  const onNoticeRef = useRef(onNotice)
  onUnlockedRef.current = onUnlocked
  onNoticeRef.current = onNotice

  function closeCheckout() {
    pollStopRef.current = true
    setCheckoutPlan('')
    setCheckoutPhase('idle')
    setCheckoutError('')
    setManualError('')
    setCheckoutBusy(false)
    setPendingCheckoutUrl('')
    checkoutSessionIdRef.current = ''
    try {
      checkoutTabRef.current?.close?.()
    } catch {
      /* ignore */
    }
    checkoutTabRef.current = null
  }

  function openStripeInNewTab(url) {
    const tab = window.open(url, '_blank', 'noopener,noreferrer')
    if (tab) checkoutTabRef.current = tab
    return Boolean(tab)
  }

  function startPaymentPolling(sessionId) {
    pollStopRef.current = false
    const stopAt = Date.now() + 60_000

    async function pollFulfill() {
      if (pollStopRef.current || !sessionId) return
      if (Date.now() > stopAt) return
      try {
        const sptBilling = await loadSptBilling()
        const data = await sptBilling.fulfillSteamCheckout(sessionId)
        if (pollStopRef.current) return
        if (data?.ok) {
          const grant = sptBilling.getStoredBillingGrant()
          setCheckoutPhase('ready')
          setCheckoutBusy(false)
          onUnlockedRef.current?.(grant)
          onNoticeRef.current?.(`${grant?.plan === 'pro' ? 'Pro' : 'Plus'} is active on this browser.`)
          return
        }
      } catch {
        /* payment still processing */
      }
      try {
        const sptBilling = await loadSptBilling()
        const sync = await sptBilling.syncSteamLicense()
        if (!pollStopRef.current && sync?.ok && sync?.isSubscribed) {
          const grant = sptBilling.getStoredBillingGrant()
          setCheckoutPhase('ready')
          setCheckoutBusy(false)
          onUnlockedRef.current?.(grant)
          return
        }
      } catch {
        /* ignore */
      }
      window.setTimeout(() => {
        void pollFulfill()
      }, 2500)
    }

    void pollFulfill()
  }

  async function ensureCheckoutSession(planId, interval, emailRaw) {
    const email = String(emailRaw || '').trim().toLowerCase()
    if (!validReceiptEmail(email)) {
      setCheckoutPhase('need_email')
      return null
    }
    if (pendingCheckoutUrl && checkoutSessionIdRef.current) {
      return { url: pendingCheckoutUrl, sessionId: checkoutSessionIdRef.current }
    }
    const sptBilling = await loadSptBilling()
    const data = await sptBilling.startSteamCheckout({
      plan: planId,
      interval,
      email,
    })
    if (!data?.url) throw new Error('No checkout URL from billing API.')
    setPendingCheckoutUrl(data.url)
    checkoutSessionIdRef.current = data.sessionId || ''
    return data
  }

  async function handleStartCheckout() {
    if (!checkoutPlan || checkoutBusy) return
    setCheckoutError('')
    const email = receiptEmail.trim().toLowerCase()
    if (!validReceiptEmail(email)) {
      setCheckoutPhase('need_email')
      setCheckoutError('Enter a valid receipt email.')
      return
    }

    setCheckoutBusy(true)
    setCheckoutPhase('loading')

    if (pendingCheckoutUrl && checkoutSessionIdRef.current) {
      openStripeInNewTab(pendingCheckoutUrl)
      setCheckoutPhase('waiting')
      setCheckoutBusy(false)
      startPaymentPolling(checkoutSessionIdRef.current)
      return
    }

    try {
      const data = await ensureCheckoutSession(checkoutPlan, billing, email)
      if (pollStopRef.current || !data) {
        setCheckoutBusy(false)
        if (!pollStopRef.current && validReceiptEmail(email)) setCheckoutPhase('idle')
        return
      }
      openStripeInNewTab(data.url)
      setCheckoutPhase('waiting')
      setCheckoutBusy(false)
      startPaymentPolling(data.sessionId)
    } catch (err) {
      if (!pollStopRef.current) {
        setCheckoutPhase('error')
        setCheckoutError(err instanceof Error ? err.message : 'Could not start checkout.')
      }
      setCheckoutBusy(false)
    }
  }

  function openPlan(planId) {
    setManualLicense('')
    setManualError('')
    setCheckoutError('')
    setCheckoutBusy(false)
    setPendingCheckoutUrl('')
    checkoutSessionIdRef.current = ''
    pollStopRef.current = false
    const email = getStoredEmail()
    setReceiptEmail(email)
    setCheckoutPhase(validReceiptEmail(email) ? 'idle' : 'need_email')
    setCheckoutPlan(planId)
  }

  const planName = checkoutPlan === 'pro' ? 'Pro' : checkoutPlan === 'plus' ? 'Plus' : ''
  const checkoutAmount = planCheckoutAmount(checkoutPlan, billing)
  const checkoutPeriod = billing === 'yearly' ? 'year' : 'month'
  const checkoutPriceLabel = `${formatUsd(checkoutAmount)} USD / ${checkoutPeriod}`
  const checkoutButtonLabel = `Checkout ${checkoutPriceLabel}`
  const checkoutButtonPending = checkoutPhase === 'loading' || checkoutPhase === 'waiting' || checkoutBusy

  return {
    billing,
    setBilling,
    openPlan,
    closeCheckout,
    checkoutPlan,
    checkoutPhase,
    receiptEmail,
    setReceiptEmail,
    manualLicense,
    setManualLicense,
    manualBusy,
    manualError,
    checkoutError,
    checkoutButtonLabel,
    checkoutButtonPending,
    handleStartCheckout,
    checkoutPriceLabel,
    planLabel: planName,
    onManualRedeem: async () => {
      setManualError('')
      setManualBusy(true)
      try {
        const sptBilling = await loadSptBilling()
        await sptBilling.redeemSteamLicense(manualLicense, getStoredEmail())
        const grant = sptBilling.getStoredBillingGrant()
        setCheckoutPhase('ready')
        onUnlocked?.(grant)
        onNotice?.('License unlocked on this browser.')
      } catch (err) {
        setManualError(err instanceof Error ? err.message : 'Could not unlock that license.')
      } finally {
        setManualBusy(false)
      }
    },
  }
}