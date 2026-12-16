/**
 * Stripe billing for Steam Price Tracker only.
 * Do not import this module from App.jsx or other routes - localStorage keys
 * below must stay unused until /tools/steam-price-tracker mounts.
 */

import { getSteamPriceTrackerApiBase, getStoredEmail } from './steamPriceTrackerApi'

const DEVICE_KEY = 'sptBillingDeviceId'
const GRANT_KEY = 'sptBillingGrant'
const LICENSE_KEY = 'sptBillingLicenseKey'
const ENTITLEMENT_KEY = 'sptEntitlement'
const ENTITLEMENT_TTL_MS = 24 * 60 * 60 * 1000

export const SPT_STRIPE_APP = 'steam-price-tracker'

export function hasBillingStorage() {
  try {
    return Boolean(
      localStorage.getItem(DEVICE_KEY) ||
        localStorage.getItem(GRANT_KEY) ||
        localStorage.getItem(LICENSE_KEY),
    )
  } catch {
    return false
  }
}

export function stripeTestMode() {
  const raw = import.meta.env.VITE_STRIPE_TEST_MODE_STEAM_PRICE_TRACKER
  if (raw === 'false') return false
  return raw === 'true' || import.meta.env.DEV
}

export function getOrCreateBillingDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (id) return id
    id = crypto.randomUUID()
    localStorage.setItem(DEVICE_KEY, id)
    return id
  } catch {
    return crypto.randomUUID()
  }
}

export function getStoredBillingGrant() {
  try {
    const raw = localStorage.getItem(GRANT_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (data?.grantUntil && new Date(data.grantUntil).getTime() < Date.now() && !data.isSubscribed) {
      return { ...data, isSubscribed: false, plan: 'basic' }
    }
    return data
  } catch {
    return null
  }
}

export function setStoredBillingGrant(grant) {
  try {
    if (!grant) localStorage.removeItem(GRANT_KEY)
    else localStorage.setItem(GRANT_KEY, JSON.stringify(grant))
  } catch {
    /* ignore */
  }
}

export function getStoredLicenseKey() {
  try {
    return localStorage.getItem(LICENSE_KEY) || ''
  } catch {
    return ''
  }
}

export function setStoredLicenseKey(key) {
  try {
    if (key) localStorage.setItem(LICENSE_KEY, key)
    else localStorage.removeItem(LICENSE_KEY)
  } catch {
    /* ignore */
  }
}

async function postBilling(path, body) {
  const base = getSteamPriceTrackerApiBase()
  if (!base) throw new Error('Billing API is not configured.')
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok && !data?.error) {
    throw new Error(`http_${res.status}`)
  }
  if (data?.error && !data?.ok) {
    throw new Error(String(data.error))
  }
  return data
}

export function isSptLicenseKey(value) {
  return /^SPT-[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || '').trim(),
  )
}

export function clearSptEntitlementCache() {
  try {
    localStorage.removeItem(ENTITLEMENT_KEY)
  } catch {
    /* ignore */
  }
}

function readEntitlementCache() {
  try {
    const raw = localStorage.getItem(ENTITLEMENT_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function writeEntitlementCache(email, payload) {
  try {
    localStorage.setItem(
      ENTITLEMENT_KEY,
      JSON.stringify({
        email: String(email).trim().toLowerCase(),
        checkedAt: Date.now(),
        ...payload,
      }),
    )
  } catch {
    /* ignore */
  }
}

export function getCachedSptEntitlement(email) {
  const addr = String(email || '')
    .trim()
    .toLowerCase()
  if (!addr) return null
  const row = readEntitlementCache()
  if (!row || row.email !== addr) return null
  if (!row.checkedAt || Date.now() - Number(row.checkedAt) > ENTITLEMENT_TTL_MS) return null
  return row
}

async function fetchSptEntitlement(email) {
  const base = getSteamPriceTrackerApiBase()
  if (!base) throw new Error('Billing API is not configured.')
  const addr = String(email).trim().toLowerCase()
  const res = await fetch(`${base}/v1/entitlement`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: addr }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not load your plan.')
  }
  return {
    plan: data.plan || 'basic',
    isPro: Boolean(data.isPro),
    isSubscribed: Boolean(data.isSubscribed),
    canManageBilling: Boolean(data.canManageBilling),
    grantUntil: data.grantUntil || null,
    source: data.source || 'basic',
  }
}

export async function resolveSptEntitlement(email, { force = false } = {}) {
  const addr = String(email || '')
    .trim()
    .toLowerCase()
  if (!addr) return null
  if (!force) {
    const cached = getCachedSptEntitlement(addr)
    if (cached) {
      return {
        plan: cached.plan || 'basic',
        isPro: Boolean(cached.isPro),
        isSubscribed: Boolean(cached.isSubscribed),
        canManageBilling: Boolean(cached.canManageBilling),
        grantUntil: cached.grantUntil || null,
        source: cached.source || 'basic',
      }
    }
  }
  const payload = await fetchSptEntitlement(addr)
  writeEntitlementCache(addr, payload)
  return payload
}

function applyGrant(data, fallbackKey = '') {
  if (!data?.ok) return data
  const key = data.licenseKey || fallbackKey
  if (key) setStoredLicenseKey(key)
  clearSptEntitlementCache()
  setStoredBillingGrant({
    isSubscribed: Boolean(data.isSubscribed ?? data.fulfilled),
    plan: data.plan || 'basic',
    grantUntil: data.grantUntil || null,
    billingProvider: 'stripe',
    licenseKey: key,
  })
  return data
}

export async function startSteamCheckout({ plan, interval, email }) {
  const device_id = getOrCreateBillingDeviceId()
  const addr = String(email || '').trim().toLowerCase()
  const data = await postBilling('/stripe/checkout-create', {
    device_id,
    email: addr,
    plan,
    interval,
    stripe_test_mode: stripeTestMode(),
  })
  if (!data?.ok || !data.url) {
    throw new Error(data?.error || 'Could not start checkout.')
  }
  return data
}

export async function fulfillSteamCheckout(sessionId) {
  const data = await postBilling('/stripe/checkout-fulfill', {
    session_id: sessionId,
    app: SPT_STRIPE_APP,
    stripe_test_mode: sessionId.startsWith('cs_test_') || stripeTestMode(),
  })
  if (data?.ok) {
    applyGrant(
      {
        ...data,
        isSubscribed: true,
        plan: data.plan || 'plus',
      },
      getStoredLicenseKey(),
    )
    const alertEmail = getStoredEmail()
    if (alertEmail) {
      await resolveSptEntitlement(alertEmail, { force: true }).catch(() => null)
    }
  }
  return data
}

export async function redeemSteamLicense(licenseKey, email) {
  const key = String(licenseKey || '').trim()
  if (!isSptLicenseKey(key)) {
    throw new Error('Paste a license key that starts with SPT-')
  }
  const data = await postBilling('/stripe/license-sync', {
    device_id: getOrCreateBillingDeviceId(),
    license_key: key,
    email: String(email || getStoredEmail() || '').trim().toLowerCase() || undefined,
  })
  if (data?.error === 'That is not a valid SPT license key.') {
    throw new Error(data.error)
  }
  if (!data?.ok) throw new Error(data?.error || 'Could not check that license.')
  if (!data.isSubscribed) {
    throw new Error('That license is not active yet. Finish Stripe checkout, then paste it again.')
  }
  applyGrant(data, key)
  const alertEmail = String(email || getStoredEmail() || '').trim().toLowerCase()
  if (alertEmail) {
    await resolveSptEntitlement(alertEmail, { force: true }).catch(() => null)
  }
  return data
}

export async function syncSteamLicense() {
  const device_id = (() => {
    try {
      return localStorage.getItem(DEVICE_KEY) || ''
    } catch {
      return ''
    }
  })()
  const license_key = getStoredLicenseKey()
  const email = getStoredEmail()
  if (!device_id && !license_key && !email) return null
  const data = await postBilling('/stripe/license-sync', {
    device_id: device_id || getOrCreateBillingDeviceId(),
    license_key: license_key || undefined,
    email: email || undefined,
  })
  if (data?.ok) {
    applyGrant(data, license_key)
    const alertEmail = String(email || getStoredEmail() || '').trim().toLowerCase()
    if (alertEmail) {
      await resolveSptEntitlement(alertEmail, { force: true }).catch(() => null)
    }
  }
  return data
}

export async function openSteamBillingPortal() {
  const data = await postBilling('/stripe/portal', {
    device_id: getOrCreateBillingDeviceId(),
    license_key: getStoredLicenseKey() || undefined,
  })
  if (!data?.ok || !data.url) throw new Error(data?.error || 'Could not open billing portal.')
  return data.url
}
