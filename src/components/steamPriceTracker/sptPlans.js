export const SPT_PLANS = [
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
    monthly: 3.99,
    yearly: 24.99,
    pros: ['Watch 1000 games', 'Unlimited alerts', 'Everything in Plus'],
  },
]

export function yearlyDiscountPercent(monthly, yearly) {
  if (!monthly || !yearly) return 0
  return Math.round((1 - yearly / (monthly * 12)) * 100)
}

export function maxYearlySavePercent() {
  return Math.max(
    0,
    ...SPT_PLANS.filter((plan) => plan.monthly > 0).map((plan) =>
      yearlyDiscountPercent(plan.monthly, plan.yearly),
    ),
  )
}

export function formatUsd(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

export function planCheckoutAmount(planId, interval) {
  const plan = SPT_PLANS.find((p) => p.id === planId)
  if (!plan) return 0
  return interval === 'yearly' ? plan.yearly : plan.monthly
}