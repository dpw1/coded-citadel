import type { Env } from './env'
import { jsonResponse } from './cors'
import { sb } from './supabase'
import { effectivePlan, normalizePlan, PLAN_CAPS, type PlanId } from './entitlements'

export const SPT_STRIPE_APP = 'steam-price-tracker'
const LICENSE_PREFIX = 'SPT-'
const TRACKER_PATH = '/tools/steam-price-tracker'

type StripeMap = Record<string, unknown>

function siteBase(env: Env) {
  return (env.SITE_ORIGIN_STEAM_PRICE_TRACKER || 'https://codedcitadel.com').replace(/\/$/, '')
}

export function checkoutSuccessUrl(env: Env) {
  const custom = env.STRIPE_SUCCESS_URL?.trim()
  if (custom) return custom
  return `${siteBase(env)}${TRACKER_PATH}/thanks?session_id={CHECKOUT_SESSION_ID}`
}

export function checkoutCancelUrl(env: Env) {
  const custom = env.STRIPE_CANCEL_URL?.trim()
  if (custom) return custom
  return `${siteBase(env)}${TRACKER_PATH}?billing=1&cancelled=1`
}

export function portalReturnUrl(env: Env) {
  return env.STRIPE_PORTAL_RETURN_URL?.trim() || `${siteBase(env)}${TRACKER_PATH}`
}

export function effectiveStripeTestMode(env: Env, clientOverride?: boolean | null) {
  if (typeof clientOverride === 'boolean') return clientOverride
  return env.STRIPE_TEST_MODE === 'true'
}

export function inferStripeTestModeFromId(id: string) {
  return id.includes('_test_')
}

function stripeSecretKey(env: Env, testMode: boolean) {
  const key = testMode ? env.STRIPE_SECRET_KEY_TEST : env.STRIPE_SECRET_KEY_LIVE
  if (!key) throw new Error(`Missing Stripe secret key (${testMode ? 'test' : 'live'})`)
  return key
}

export function stripeWebhookSecretForLivemode(env: Env, livemode: boolean) {
  const secret = livemode ? env.STRIPE_WEBHOOK_SECRET_LIVE : env.STRIPE_WEBHOOK_SECRET_TEST
  if (!secret) throw new Error(`Missing webhook secret (${livemode ? 'live' : 'test'})`)
  return secret
}

export function generateLicenseKey() {
  return `${LICENSE_PREFIX}${crypto.randomUUID()}`
}

export function isStripeLicenseKey(value: string) {
  return new RegExp(`^${LICENSE_PREFIX}[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`, 'i').test(
    value.trim(),
  )
}

export function isSubscribedFromStripeStatus(status: string) {
  return ['active', 'trialing', 'past_due'].includes(status)
}

export function periodEndIso(sub: { current_period_end?: number }) {
  if (!sub.current_period_end) return null
  return new Date(sub.current_period_end * 1000).toISOString()
}

export async function stripeRequest<T = StripeMap>(
  env: Env,
  testMode: boolean,
  method: string,
  path: string,
  formBody?: Record<string, string | undefined>,
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${stripeSecretKey(env, testMode)}`,
  }
  let body: string | undefined
  if (formBody) {
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries(formBody)) {
      if (v !== undefined && v !== '') params.append(k, v)
    }
    body = params.toString()
    headers['Content-Type'] = 'application/x-www-form-urlencoded'
  }
  const res = await fetch(`https://api.stripe.com/v1${path}`, { method, headers, body })
  const text = await res.text()
  let json: T
  try {
    json = text ? (JSON.parse(text) as T) : ({} as T)
  } catch {
    throw new Error(`Stripe invalid JSON: ${text.slice(0, 200)}`)
  }
  if (!res.ok) {
    const err = json as { error?: { message?: string } }
    throw new Error(err?.error?.message || `Stripe HTTP ${res.status}`)
  }
  return json
}

export async function retrieveCheckoutSession(env: Env, sessionId: string) {
  return stripeRequest(env, inferStripeTestModeFromId(sessionId), 'GET', `/checkout/sessions/${sessionId}`)
}

export async function retrieveSubscription(env: Env, subscriptionId: string, testMode: boolean) {
  return stripeRequest(env, testMode, 'GET', `/subscriptions/${subscriptionId}`)
}

export function resolvePriceId(
  env: Env,
  plan: PlanId,
  interval: 'monthly' | 'yearly',
  testMode: boolean,
) {
  const key =
    plan === 'plus'
      ? interval === 'yearly'
        ? testMode
          ? env.STRIPE_PRICE_ID_PLUS_YEARLY_TEST
          : env.STRIPE_PRICE_ID_PLUS_YEARLY
        : testMode
          ? env.STRIPE_PRICE_ID_PLUS_MONTHLY_TEST
          : env.STRIPE_PRICE_ID_PLUS_MONTHLY
      : interval === 'yearly'
        ? testMode
          ? env.STRIPE_PRICE_ID_PRO_YEARLY_TEST
          : env.STRIPE_PRICE_ID_PRO_YEARLY
        : testMode
          ? env.STRIPE_PRICE_ID_PRO_MONTHLY_TEST
          : env.STRIPE_PRICE_ID_PRO_MONTHLY
  if (!key) throw new Error(`Missing Stripe price id for ${plan} ${interval} (${testMode ? 'test' : 'live'})`)
  return key
}

export async function verifyStripeWebhook(rawBody: string, signatureHeader: string | null, secret: string) {
  if (!signatureHeader) return false
  const parts = signatureHeader.split(',').map((p) => p.trim())
  let timestamp = ''
  const signatures: string[] = []
  for (const part of parts) {
    const [k, v] = part.split('=')
    if (k === 't') timestamp = v
    if (k === 'v1') signatures.push(v)
  }
  if (!timestamp || !signatures.length) return false
  const encoder = new TextEncoder()
  const payload = encoder.encode(`${timestamp}.${rawBody}`)
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const sig = await crypto.subtle.sign('HMAC', key, payload)
  const expected = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
  const ts = parseInt(timestamp, 10)
  if (Math.abs(Date.now() / 1000 - ts) > 300) return false
  return signatures.some((s) => timingSafeEqual(s, expected))
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let out = 0
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return out === 0
}

async function upsertLicenseGrant(opts: {
  env: Env
  deviceId: string
  licenseKey: string
  subscriptionId?: string | null
  customerId?: string | null
  customerEmail?: string | null
  plan: PlanId
  grantUntil: string | null
  stripeStatus: string
  isSubscribed: boolean
  testMode: boolean
}) {
  await sb(opts.env, 'spt_stripe_license_device_grants?on_conflict=device_id,license_key', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates',
    body: JSON.stringify({
      device_id: opts.deviceId,
      license_key: opts.licenseKey,
      subscription_id: opts.subscriptionId ?? null,
      customer_id: opts.customerId ?? null,
      customer_email: opts.customerEmail?.toLowerCase() ?? null,
      plan: opts.plan,
      grant_until: opts.grantUntil,
      is_lifetime: false,
      stripe_status: opts.stripeStatus,
      is_subscribed: opts.isSubscribed,
      test_mode: opts.testMode,
      is_active: true,
      updated_at: new Date().toISOString(),
    }),
  })
}

async function upsertSubGrant(opts: {
  env: Env
  deviceId: string
  subscriptionId: string
  customerId?: string | null
  customerEmail?: string | null
  plan: PlanId
  stripeStatus: string
  grantUntil: string | null
  testMode: boolean
  isActive: boolean
}) {
  const isSubscribed = isSubscribedFromStripeStatus(opts.stripeStatus)
  await sb(opts.env, 'spt_stripe_subscription_device_grants?on_conflict=device_id,subscription_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates',
    body: JSON.stringify({
      device_id: opts.deviceId,
      subscription_id: opts.subscriptionId,
      customer_id: opts.customerId ?? null,
      customer_email: opts.customerEmail?.toLowerCase() ?? null,
      plan: opts.plan,
      is_subscribed: isSubscribed,
      stripe_status: opts.stripeStatus,
      current_period_end: opts.grantUntil,
      grant_until: opts.grantUntil,
      test_mode: opts.testMode,
      is_active: opts.isActive && (isSubscribed || Boolean(opts.grantUntil && new Date(opts.grantUntil).getTime() > Date.now())),
      updated_at: new Date().toISOString(),
    }),
  })
}

async function applySubscriberPlan(env: Env, email: string | null | undefined, patch: Record<string, unknown>) {
  const addr = String(email || '').trim().toLowerCase()
  if (!addr) return
  await sb(env, `subscribers?email=eq.${encodeURIComponent(addr)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function activateFromCheckoutSession(env: Env, session: StripeMap, testMode: boolean) {
  const meta = (session.metadata as Record<string, string>) || {}
  if (meta.app && meta.app !== SPT_STRIPE_APP) return
  const deviceId = meta.device_id?.trim()
  const licenseKey = meta.license_key?.trim()
  const plan = normalizePlan(meta.plan)
  if (plan === 'basic') return
  const subscriptionId = (session.subscription as string | null) || null
  const customerId = (session.customer as string | null) || null
  const email =
    (session.customer_details as { email?: string } | undefined)?.email ||
    meta.email ||
    null
  if (!deviceId || !licenseKey) return

  let stripeStatus = 'active'
  let grantUntil: string | null = null
  let isSubscribed = true
  if (subscriptionId) {
    const sub = await retrieveSubscription(env, subscriptionId, testMode)
    stripeStatus = String(sub.status ?? 'active')
    grantUntil = periodEndIso(sub as { current_period_end?: number })
    isSubscribed = isSubscribedFromStripeStatus(stripeStatus)
  }

  await upsertLicenseGrant({
    env,
    deviceId,
    licenseKey,
    subscriptionId,
    customerId,
    customerEmail: email,
    plan,
    grantUntil,
    stripeStatus,
    isSubscribed,
    testMode,
  })
  if (subscriptionId) {
    await upsertSubGrant({
      env,
      deviceId,
      subscriptionId,
      customerId,
      customerEmail: email,
      plan,
      stripeStatus,
      grantUntil,
      testMode,
      isActive: true,
    })
  }
  await sb(env, `spt_stripe_license_pending?license_key=eq.${encodeURIComponent(licenseKey)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      status: 'activated',
      subscription_id: subscriptionId,
      customer_id: customerId,
      email: email?.toLowerCase() ?? null,
      updated_at: new Date().toISOString(),
    }),
  })
  // Plan is attached to an alert email only when the user redeems the license key.
}

async function handleSubscriptionUpdated(env: Env, obj: StripeMap, testMode: boolean) {
  const subscriptionId = String(obj.id || '')
  const meta = (obj.metadata as Record<string, string>) || {}
  const deviceId = meta.device_id?.trim()
  const licenseKey = meta.license_key?.trim()
  const plan = normalizePlan(meta.plan)
  const status = String(obj.status || '')
  const grantUntil = periodEndIso(obj as { current_period_end?: number })
  const customerId = (obj.customer as string | null) || null
  const email = meta.email || null
  if (deviceId && subscriptionId) {
    await upsertSubGrant({
      env,
      deviceId,
      subscriptionId,
      customerId,
      customerEmail: email,
      plan,
      stripeStatus: status,
      grantUntil,
      testMode,
      isActive: true,
    })
  }
  if (deviceId && licenseKey && plan !== 'basic') {
    await upsertLicenseGrant({
      env,
      deviceId,
      licenseKey,
      subscriptionId,
      customerId,
      customerEmail: email,
      plan,
      grantUntil,
      stripeStatus: status,
      isSubscribed: isSubscribedFromStripeStatus(status),
      testMode,
    })
  }
  const paid = isSubscribedFromStripeStatus(status)
  if (subscriptionId) {
    await sb(env, `subscribers?stripe_subscription_id=eq.${encodeURIComponent(subscriptionId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        plan: paid ? plan : 'basic',
        stripe_customer_id: customerId,
        plan_until: grantUntil,
      }),
    })
  }
}

async function handleSubscriptionDeleted(env: Env, obj: StripeMap) {
  const subscriptionId = String(obj.id || '')
  if (subscriptionId) {
    await sb(
      env,
      `spt_stripe_subscription_device_grants?subscription_id=eq.${encodeURIComponent(subscriptionId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          is_subscribed: false,
          is_active: false,
          stripe_status: 'canceled',
          updated_at: new Date().toISOString(),
        }),
      },
    )
    await sb(env, `subscribers?stripe_subscription_id=eq.${encodeURIComponent(subscriptionId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        plan: 'basic',
        plan_until: null,
      }),
    })
  }
}

async function tryActivatePendingLicense(env: Env, licenseKey: string) {
  const pending = (await sb(
    env,
    `spt_stripe_license_pending?license_key=eq.${encodeURIComponent(licenseKey)}&select=*`,
  )) as Array<{ checkout_session_id?: string }>
  const sessionId = pending[0]?.checkout_session_id
  if (!sessionId) return
  const session = await retrieveCheckoutSession(env, sessionId)
  const testMode = inferStripeTestModeFromId(sessionId)
  const paymentStatus = String(session.payment_status ?? '')
  if (paymentStatus !== 'paid' && session.status !== 'complete') return
  await activateFromCheckoutSession(env, session, testMode)
}

export async function bindLicenseKey(
  env: Env,
  opts: { licenseKey: string; deviceId?: string; email?: string },
) {
  const licenseKey = opts.licenseKey.trim()
  if (!isStripeLicenseKey(licenseKey)) {
    return { ok: false as const, error: 'invalid_key', isSubscribed: false, plan: 'basic' as const, gamesCap: PLAN_CAPS.basic }
  }
  let rows = (await sb(
    env,
    `spt_stripe_license_device_grants?license_key=eq.${encodeURIComponent(licenseKey)}&is_active=eq.true&select=*`,
  )) as Array<Record<string, unknown>>
  if (!rows[0]) {
    await tryActivatePendingLicense(env, licenseKey)
    rows = (await sb(
      env,
      `spt_stripe_license_device_grants?license_key=eq.${encodeURIComponent(licenseKey)}&is_active=eq.true&select=*`,
    )) as Array<Record<string, unknown>>
  }
  const grant = rows[0]
  if (!grant) {
    return { ok: true as const, isSubscribed: false, plan: 'basic' as const, gamesCap: PLAN_CAPS.basic }
  }
  const until = (grant.grant_until as string | null) || null
  const subscribed = Boolean(grant.is_subscribed) && (!until || new Date(until).getTime() > Date.now())
  const plan = subscribed ? normalizePlan(String(grant.plan || 'plus')) : 'basic'
  const deviceId = opts.deviceId?.trim()
  if (subscribed && deviceId) {
    await upsertLicenseGrant({
      env,
      deviceId,
      licenseKey,
      subscriptionId: (grant.subscription_id as string) || null,
      customerId: (grant.customer_id as string) || null,
      customerEmail: (grant.customer_email as string) || null,
      plan,
      grantUntil: until,
      stripeStatus: String(grant.stripe_status || 'active'),
      isSubscribed: true,
      testMode: Boolean(grant.test_mode),
    })
  }
  const email = String(opts.email || '').trim().toLowerCase()
  if (subscribed && email) {
    const existing = (await sb(
      env,
      `subscribers?email=eq.${encodeURIComponent(email)}&select=id`,
    )) as Array<{ id: string }>
    if (!existing[0]) {
      await sb(env, 'subscribers', {
        method: 'POST',
        prefer: 'return=minimal',
        body: JSON.stringify({ email, source: 'license' }),
      })
    }
    await applySubscriberPlan(env, email, {
      plan,
      stripe_customer_id: grant.customer_id ?? null,
      stripe_subscription_id: grant.subscription_id ?? null,
      plan_until: until,
    })
  }
  return {
    ok: true as const,
    isSubscribed: subscribed,
    plan,
    gamesCap: PLAN_CAPS[plan],
    grantUntil: until,
    licenseKey: grant.license_key,
    billingProvider: 'stripe',
  }
}

function coerceBool(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value
  if (value === 'true' || value === 1) return true
  if (value === 'false' || value === 0) return false
  return undefined
}

export async function handleStripeCheckoutCreate(request: Request, env: Env, origin: string | null) {
  const body = (await request.json()) as {
    device_id?: string
    email?: string
    plan?: string
    interval?: string
    stripe_test_mode?: boolean
  }
  const deviceId = String(body.device_id || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const plan = normalizePlan(body.plan)
  const interval = body.interval === 'monthly' ? 'monthly' : 'yearly'
  if (!deviceId) return jsonResponse({ ok: false, error: 'device_id required' }, 400, origin)
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ ok: false, error: 'email required' }, 400, origin)
  }
  if (plan === 'basic') return jsonResponse({ ok: false, error: 'Choose Plus or Pro' }, 400, origin)
  const testMode = effectiveStripeTestMode(env, body.stripe_test_mode)
  const priceId = resolvePriceId(env, plan, interval, testMode)
  const licenseKey = generateLicenseKey()
  const managed = env.STRIPE_MANAGED_PAYMENTS_ENABLED === 'true' ? 'true' : 'false'
  const session = await stripeRequest(env, testMode, 'POST', '/checkout/sessions', {
    mode: 'subscription',
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    success_url: checkoutSuccessUrl(env),
    cancel_url: checkoutCancelUrl(env),
    customer_email: email,
    client_reference_id: deviceId,
    'metadata[device_id]': deviceId,
    'metadata[license_key]': licenseKey,
    'metadata[app]': SPT_STRIPE_APP,
    'metadata[email]': email,
    'metadata[plan]': plan,
    'metadata[interval]': interval,
    'subscription_data[metadata][device_id]': deviceId,
    'subscription_data[metadata][license_key]': licenseKey,
    'subscription_data[metadata][app]': SPT_STRIPE_APP,
    'subscription_data[metadata][email]': email,
    'subscription_data[metadata][plan]': plan,
    'managed_payments[enabled]': managed,
  })
  const sessionId = String(session.id ?? '')
  const url = String(session.url ?? '')
  if (!url) return jsonResponse({ ok: false, error: 'No checkout URL from Stripe' }, 502, origin)
  await sb(env, 'spt_stripe_license_pending', {
    method: 'POST',
    prefer: 'return=minimal',
    body: JSON.stringify({
      license_key: licenseKey,
      checkout_session_id: sessionId,
      device_id: deviceId,
      email,
      plan,
      interval,
      status: 'pending',
      test_mode: testMode,
    }),
  })
  return jsonResponse({ ok: true, url, sessionId, licenseKey }, 200, origin)
}

export async function handleStripeCheckoutFulfill(request: Request, env: Env, origin: string | null) {
  const body = (await request.json()) as { session_id?: string; app?: string; stripe_test_mode?: boolean }
  const sessionId = String(body.session_id || '').trim()
  if (!sessionId) return jsonResponse({ ok: false, error: 'session_id required' }, 400, origin)
  if (body.app && body.app !== SPT_STRIPE_APP) {
    return jsonResponse({ ok: false, error: 'wrong app' }, 400, origin)
  }
  const session = await retrieveCheckoutSession(env, sessionId)
  const testMode = coerceBool(body.stripe_test_mode) ?? inferStripeTestModeFromId(sessionId)
  const paymentStatus = String(session.payment_status ?? '')
  if (paymentStatus !== 'paid' && session.status !== 'complete') {
    return jsonResponse({ ok: false, error: 'payment_not_complete' }, 402, origin)
  }
  await activateFromCheckoutSession(env, session, testMode)
  const meta = (session.metadata as Record<string, string>) || {}
  const licenseKey = meta.license_key?.trim() || null
  let grantUntil: string | null = null
  const subId = session.subscription as string | null
  if (subId) {
    try {
      const sub = await retrieveSubscription(env, subId, testMode)
      grantUntil = periodEndIso(sub as { current_period_end?: number })
    } catch {
      /* ignore */
    }
  }
  return jsonResponse(
    {
      ok: true,
      fulfilled: true,
      licenseKey,
      grantUntil,
      plan: normalizePlan(meta.plan),
      livemode: !testMode,
      deviceId: meta.device_id ?? null,
    },
    200,
    origin,
  )
}

export async function handleStripeLicenseSync(request: Request, env: Env, origin: string | null) {
  const body = (await request.json()) as { device_id?: string; license_key?: string; email?: string }
  const deviceId = String(body.device_id || '').trim()
  const licenseKey = String(body.license_key || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  if (licenseKey) {
    const bound = await bindLicenseKey(env, { licenseKey, deviceId, email })
    if (!bound.ok && bound.error === 'invalid_key') {
      return jsonResponse({ ok: false, error: 'That is not a valid SPT license key.' }, 400, origin)
    }
    return jsonResponse(bound, 200, origin)
  }
  if (!deviceId) {
    return jsonResponse({ ok: false, error: 'license_key required' }, 400, origin)
  }
  const rows = (await sb(
    env,
    `spt_stripe_license_device_grants?device_id=eq.${encodeURIComponent(deviceId)}&is_active=eq.true&select=*&order=updated_at.desc&limit=1`,
  )) as Array<Record<string, unknown>>
  const grant = rows[0]
  if (!grant) {
    return jsonResponse({ ok: true, isSubscribed: false, plan: 'basic', gamesCap: PLAN_CAPS.basic }, 200, origin)
  }
  const until = grant.grant_until as string | null
  const subscribed = Boolean(grant.is_subscribed) && (!until || new Date(until).getTime() > Date.now())
  const plan = subscribed ? normalizePlan(String(grant.plan || 'plus')) : 'basic'
  if (subscribed && email) {
    await bindLicenseKey(env, { licenseKey: String(grant.license_key || ''), deviceId, email })
  }
  return jsonResponse(
    {
      ok: true,
      isSubscribed: subscribed,
      plan,
      gamesCap: PLAN_CAPS[plan],
      grantUntil: until,
      licenseKey: grant.license_key,
      billingProvider: 'stripe',
    },
    200,
    origin,
  )
}

export async function handleStripePortal(request: Request, env: Env, origin: string | null) {
  const body = (await request.json()) as { device_id?: string; license_key?: string }
  const deviceId = String(body.device_id || '').trim()
  const licenseKey = String(body.license_key || '').trim()
  if (!deviceId && !licenseKey) return jsonResponse({ ok: false, error: 'device_id required' }, 400, origin)
  let rows: Array<{ customer_id: string | null; test_mode: boolean }> = []
  if (licenseKey) {
    rows = (await sb(
      env,
      `spt_stripe_license_device_grants?license_key=eq.${encodeURIComponent(licenseKey)}&select=customer_id,test_mode&limit=1`,
    )) as typeof rows
  } else {
    rows = (await sb(
      env,
      `spt_stripe_license_device_grants?device_id=eq.${encodeURIComponent(deviceId)}&is_active=eq.true&select=customer_id,test_mode&limit=1`,
    )) as typeof rows
  }
  const customerId = rows[0]?.customer_id
  if (!customerId) return jsonResponse({ ok: false, error: 'No billing customer for this device' }, 404, origin)
  const testMode = Boolean(rows[0]?.test_mode)
  const portal = await stripeRequest(env, testMode, 'POST', '/billing_portal/sessions', {
    customer: customerId,
    return_url: portalReturnUrl(env),
  })
  const url = String(portal.url ?? '')
  if (!url) return jsonResponse({ ok: false, error: 'No portal URL' }, 502, origin)
  return jsonResponse({ ok: true, url, portalUrl: url }, 200, origin)
}

export async function handleStripeWebhook(request: Request, env: Env, origin: string | null) {
  const rawBody = await request.text()
  const signature = request.headers.get('Stripe-Signature')
  let event: { type?: string; livemode?: boolean; data?: { object?: StripeMap } }
  try {
    event = JSON.parse(rawBody)
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400, origin)
  }
  const livemode = Boolean(event.livemode)
  const secret = stripeWebhookSecretForLivemode(env, livemode)
  if (!(await verifyStripeWebhook(rawBody, signature, secret))) {
    return jsonResponse({ error: 'Invalid signature' }, 401, origin)
  }
  const type = event.type ?? ''
  const obj = event.data?.object ?? {}
  const testMode = !livemode
  try {
    if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
      await activateFromCheckoutSession(env, obj, testMode)
    } else if (type === 'customer.subscription.updated' || type === 'customer.subscription.created') {
      await handleSubscriptionUpdated(env, obj, testMode)
    } else if (type === 'customer.subscription.deleted') {
      await handleSubscriptionDeleted(env, obj)
    }
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    console.log('[spt] stripe webhook', type, detail)
    return jsonResponse({ error: detail }, 500, origin)
  }
  return jsonResponse({ ok: true, type }, 200, origin)
}

export function grantJsonForSubscriber(sub: { plan?: string | null; plan_until?: string | null }) {
  const plan = effectivePlan(sub)
  return { plan, gamesCap: PLAN_CAPS[plan], planUntil: sub.plan_until || null }
}
