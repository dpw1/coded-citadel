const PLAN_RANK = { basic: 0, plus: 1, pro: 2 }

/** @typedef {{ plan: string, isPro?: boolean, isSubscribed?: boolean, canManageBilling?: boolean, source?: string }} SptEntitlement */

/**
 * Merge Stripe local grant with email entitlement from Worker (whitelist / subscriber / stripe by email).
 */
export function mergeSptAccountView(stripeGrant, entitlement) {
  const stripeSub = Boolean(stripeGrant?.isSubscribed)
  const stripePlan = stripeSub ? stripeGrant?.plan || 'basic' : 'basic'
  const entPlan = entitlement?.plan || 'basic'
  let plan = PLAN_RANK[entPlan] >= PLAN_RANK[stripePlan] ? entPlan : stripePlan
  if (entitlement?.isPro) plan = 'pro'
  const isSubscribed = stripeSub || Boolean(entitlement?.isSubscribed)
  const canManageBilling = stripeSub || Boolean(entitlement?.canManageBilling)
  return {
    plan,
    isSubscribed,
    canManageBilling,
    entitlement,
    stripeGrant,
  }
}

/**
 * @returns {'get_started'|'manage_billing'|'current_plan'|'included'|'subscribe'}
 */
export function planCardAction(cardPlanId, account) {
  const current = account?.isSubscribed ? account.plan : 'basic'
  if (cardPlanId === 'basic') return 'get_started'
  if (cardPlanId === current) {
    if (current === 'basic') return 'get_started'
    return account.canManageBilling ? 'manage_billing' : 'current_plan'
  }
  if (PLAN_RANK[cardPlanId] < PLAN_RANK[current]) return 'included'
  return 'subscribe'
}