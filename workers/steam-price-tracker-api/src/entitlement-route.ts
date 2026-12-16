import type { Env } from './env'
import { jsonResponse } from './cors'
import { effectivePlan, normalizePlan, type PlanId } from './entitlements'
import { sb } from './supabase'

type SubscriberRow = {
  plan?: string | null
  plan_until?: string | null
  stripe_customer_id?: string | null
}

type StripeGrantRow = {
  plan?: string
  grant_until?: string | null
  is_subscribed?: boolean
  customer_id?: string | null
  stripe_status?: string | null
}

function isPaidPlan(plan: PlanId) {
  return plan === 'plus' || plan === 'pro'
}

async function isWhitelisted(env: Env, email: string) {
  try {
    const rows = (await sb(
      env,
      `tracker_whitelist?email=eq.${encodeURIComponent(email)}&select=email`,
    )) as Array<{ email: string }>
    return Boolean(rows[0])
  } catch {
    return false
  }
}

async function subscriberFor(env: Env, email: string): Promise<SubscriberRow | null> {
  const rows = (await sb(
    env,
    `subscribers?email=eq.${encodeURIComponent(email)}&select=plan,plan_until,stripe_customer_id`,
  )) as SubscriberRow[]
  return rows[0] || null
}

async function activeStripeGrantFor(env: Env, email: string): Promise<StripeGrantRow | null> {
  const rows = (await sb(
    env,
    `spt_stripe_license_device_grants?customer_email=eq.${encodeURIComponent(email)}&is_active=eq.true&select=plan,grant_until,is_subscribed,customer_id,stripe_status&order=updated_at.desc&limit=5`,
  )) as StripeGrantRow[]
  for (const grant of rows) {
    const until = grant.grant_until || null
    const subscribed = Boolean(grant.is_subscribed) && (!until || new Date(until).getTime() > Date.now())
    if (subscribed) return grant
  }
  return null
}

export async function handleEntitlement(request: Request, env: Env, origin: string | null) {
  const body = (await request.json().catch(() => ({}))) as { email?: string }
  const email = String(body.email || '')
    .trim()
    .toLowerCase()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ ok: false, error: 'email required' }, 400, origin)
  }

  const whitelisted = await isWhitelisted(env, email)
  if (whitelisted) {
    const sub = await subscriberFor(env, email)
    const customerId = sub?.stripe_customer_id || null
    const stripeGrant = customerId ? null : await activeStripeGrantFor(env, email)
    const canManageBilling = Boolean(customerId || stripeGrant?.customer_id)
    return jsonResponse(
      {
        ok: true,
        plan: 'pro' as const,
        isPro: true,
        isSubscribed: true,
        canManageBilling,
        grantUntil: null,
        source: 'whitelist' as const,
      },
      200,
      origin,
    )
  }

  const sub = await subscriberFor(env, email)
  if (sub) {
    const plan = effectivePlan({
      id: '',
      email,
      plan: sub.plan,
      plan_until: sub.plan_until,
    })
    if (isPaidPlan(plan)) {
      const canManageBilling = Boolean(sub.stripe_customer_id)
      return jsonResponse(
        {
          ok: true,
          plan,
          isPro: plan === 'pro',
          isSubscribed: true,
          canManageBilling,
          grantUntil: sub.plan_until || null,
          source: 'subscriber' as const,
        },
        200,
        origin,
      )
    }
  }

  const grant = await activeStripeGrantFor(env, email)
  if (grant) {
    const plan = normalizePlan(grant.plan)
    if (isPaidPlan(plan)) {
      return jsonResponse(
        {
          ok: true,
          plan,
          isPro: plan === 'pro',
          isSubscribed: true,
          canManageBilling: Boolean(grant.customer_id),
          grantUntil: grant.grant_until || null,
          source: 'stripe' as const,
        },
        200,
        origin,
      )
    }
  }

  return jsonResponse(
    {
      ok: true,
      plan: 'basic' as const,
      isPro: false,
      isSubscribed: false,
      canManageBilling: false,
      grantUntil: null,
      source: 'basic' as const,
    },
    200,
    origin,
  )
}