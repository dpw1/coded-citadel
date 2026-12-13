import type { Env } from '../env'

const TIERS = ['getitems', 'appdetails', 'itad'] as const
export type SteamTier = (typeof TIERS)[number]

export async function isTierHealthy(env: Env, tier: SteamTier): Promise<boolean> {
  const raw = await env.STEAM_PRICE_TRACKER_KV.get(`circuit:${tier}`)
  if (!raw) return true
  try {
    const data = JSON.parse(raw) as { unhealthyUntil?: number }
    return !data.unhealthyUntil || Date.now() > data.unhealthyUntil
  } catch {
    return true
  }
}

export async function recordTierResult(env: Env, tier: SteamTier, ok: boolean) {
  const key = `circuit:${tier}`
  const raw = await env.STEAM_PRICE_TRACKER_KV.get(key)
  let failures = 0
  if (raw) {
    try {
      failures = Number((JSON.parse(raw) as { failures?: number }).failures) || 0
    } catch {
      failures = 0
    }
  }
  if (ok) {
    await env.STEAM_PRICE_TRACKER_KV.put(key, JSON.stringify({ failures: 0, lastOk: Date.now() }))
    return
  }
  failures += 1
  const unhealthyUntil = failures >= 3 ? Date.now() + 15 * 60 * 1000 : 0
  await env.STEAM_PRICE_TRACKER_KV.put(
    key,
    JSON.stringify({ failures, lastFail: Date.now(), unhealthyUntil }),
  )
}

export async function getCircuitSnapshot(env: Env) {
  const out: Record<string, unknown> = {}
  for (const tier of TIERS) {
    const raw = await env.STEAM_PRICE_TRACKER_KV.get(`circuit:${tier}`)
    out[tier] = raw ? JSON.parse(raw) : { failures: 0 }
  }
  return out
}
