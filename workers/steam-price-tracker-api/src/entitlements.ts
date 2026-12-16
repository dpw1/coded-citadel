export const PLAN_CAPS = { basic: 1, plus: 50, pro: 1000 } as const

export type PlanId = keyof typeof PLAN_CAPS

export function normalizePlan(plan?: string | null): PlanId {
  if (plan === 'plus' || plan === 'pro') return plan
  return 'basic'
}

export function gameCapFor(plan: PlanId, whitelist: boolean): number {
  if (whitelist) return 1_000_000
  return PLAN_CAPS[plan]
}

export function uniqueLiveAppids(alerts: Array<{ appid: number }>): Set<number> {
  return new Set(alerts.map((a) => a.appid))
}

export function wouldExceedGameCap(
  alerts: Array<{ appid: number }>,
  appid: number,
  cap: number,
): boolean {
  const ids = uniqueLiveAppids(alerts)
  if (ids.has(appid)) return false
  return ids.size >= cap
}

export type SubEntitlement = {
  id: string
  email: string
  plan?: string | null
  plan_until?: string | null
}

export function effectivePlan(sub: SubEntitlement): PlanId {
  const plan = normalizePlan(sub.plan)
  if (plan === 'basic') return 'basic'
  if (!sub.plan_until) return plan
  if (new Date(sub.plan_until).getTime() > Date.now()) return plan
  return 'basic'
}
