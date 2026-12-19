import type { Env } from './env'
import { sb } from './supabase'

export type PriceSnapshot = {
  final_cents: number | null
  discount_percent: number
  checked_at?: string
}

export type HistoryPoint = {
  appid: number
  country_code: string
  final_cents: number
  discount_percent: number
  observed_at: string
}

export type HistoryWrite =
  | { type: 'none' }
  | { type: 'seed'; point: PriceSnapshot }
  | { type: 'change'; seedPrevious: PriceSnapshot; point: PriceSnapshot }

export function priceSnapshotChanged(
  prev: PriceSnapshot | null | undefined,
  next: PriceSnapshot,
): boolean {
  if (!prev) return true
  return prev.final_cents !== next.final_cents || prev.discount_percent !== next.discount_percent
}

export function decidePriceHistoryWrite(
  prev: PriceSnapshot | null | undefined,
  next: PriceSnapshot,
): HistoryWrite {
  if (next.final_cents == null) return { type: 'none' }
  if (!prev || prev.final_cents == null) {
    return { type: 'seed', point: next }
  }
  if (!priceSnapshotChanged(prev, next)) return { type: 'none' }
  return { type: 'change', seedPrevious: prev, point: next }
}

export function priceChangeCount(points: Array<{ final_cents?: number | null }> | null | undefined): number {
  const n = Array.isArray(points) ? points.length : 0
  return Math.max(0, n - 1)
}

export async function upsertAppPrice(
  env: Env,
  quote: {
    appid: number
    country_code?: string
    currency: string
    initial_cents: number | null
    final_cents: number | null
    discount_percent: number
  },
  cc: string,
) {
  await sb(env, 'app_prices', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates',
    body: JSON.stringify({
      appid: quote.appid,
      country_code: quote.country_code || cc,
      currency: quote.currency,
      initial_cents: quote.initial_cents,
      final_cents: quote.final_cents,
      discount_percent: quote.discount_percent,
      checked_at: new Date().toISOString(),
    }),
  })
}

async function insertHistoryRow(
  env: Env,
  row: {
    appid: number
    country_code: string
    final_cents: number
    discount_percent: number
    observed_at?: string
  },
) {
  await sb(env, 'price_history', {
    method: 'POST',
    body: JSON.stringify({
      appid: row.appid,
      country_code: row.country_code,
      final_cents: row.final_cents,
      discount_percent: row.discount_percent,
      ...(row.observed_at ? { observed_at: row.observed_at } : {}),
    }),
  })
}

export async function seedPriceHistoryIfEmpty(
  env: Env,
  quote: {
    appid: number
    country_code?: string
    final_cents: number | null
    discount_percent: number
  },
  cc: string,
) {
  if (quote.final_cents == null) return
  const country = quote.country_code || cc
  try {
    const existing = (await sb(
      env,
      `price_history?appid=eq.${quote.appid}&country_code=eq.${encodeURIComponent(country)}&select=id&limit=1`,
    )) as Array<{ id: number }>
    if (existing[0]) return
    await insertHistoryRow(env, {
      appid: quote.appid,
      country_code: country,
      final_cents: quote.final_cents,
      discount_percent: quote.discount_percent,
    })
  } catch (err) {
    console.log('[spt] price_history seed', err)
  }
}

export async function persistPriceHistory(
  env: Env,
  prev: PriceSnapshot | null | undefined,
  quote: {
    appid: number
    country_code?: string
    final_cents: number | null
    discount_percent: number
  },
  cc: string,
) {
  const country = quote.country_code || cc
  const next: PriceSnapshot = {
    final_cents: quote.final_cents,
    discount_percent: quote.discount_percent,
  }
  const decision = decidePriceHistoryWrite(prev, next)
  if (decision.type === 'none') return
  try {
    if (decision.type === 'seed') {
      await insertHistoryRow(env, {
        appid: quote.appid,
        country_code: country,
        final_cents: decision.point.final_cents as number,
        discount_percent: decision.point.discount_percent,
      })
      return
    }
    const existing = (await sb(
      env,
      `price_history?appid=eq.${quote.appid}&country_code=eq.${encodeURIComponent(country)}&select=id&limit=1`,
    )) as Array<{ id: number }>
    if (!existing[0] && decision.seedPrevious.final_cents != null) {
      await insertHistoryRow(env, {
        appid: quote.appid,
        country_code: country,
        final_cents: decision.seedPrevious.final_cents,
        discount_percent: decision.seedPrevious.discount_percent,
        observed_at: decision.seedPrevious.checked_at,
      })
    }
    await insertHistoryRow(env, {
      appid: quote.appid,
      country_code: country,
      final_cents: decision.point.final_cents as number,
      discount_percent: decision.point.discount_percent,
    })
  } catch (err) {
    console.log('[spt] price_history', err)
  }
}

export async function fetchPriceHistoryForAppids(env: Env, appids: number[]): Promise<HistoryPoint[]> {
  const unique = [...new Set(appids.filter((id) => Number.isFinite(id)))]
  if (!unique.length) return []
  const rows: HistoryPoint[] = []
  for (let i = 0; i < unique.length; i += 80) {
    const chunk = unique.slice(i, i + 80)
    const part = (await sb(
      env,
      `price_history?appid=in.(${chunk.join(',')})&select=appid,country_code,final_cents,discount_percent,observed_at&order=observed_at.asc`,
      { headers: { Range: '0-4999', Prefer: 'count=none' } },
    )) as HistoryPoint[]
    if (Array.isArray(part)) rows.push(...part)
  }
  return rows
}

export function attachPriceHistory<T extends { appid: number; country_code: string }>(
  alerts: T[],
  historyRows: HistoryPoint[] | null | undefined,
): Array<
  T & {
    price_history: Array<{
      final_cents: number
      discount_percent: number
      observed_at: string
    }>
  }
> {
  const rows = Array.isArray(historyRows) ? historyRows : []
  const byKey = new Map<string, HistoryPoint[]>()
  for (const row of rows) {
    const cc = String(row.country_code || '').toUpperCase()
    const key = `${row.appid}:${cc}`
    const list = byKey.get(key) || []
    list.push(row)
    byKey.set(key, list)
  }
  return alerts.map((alert) => {
    const cc = String(alert.country_code || '').toUpperCase()
    const points = byKey.get(`${alert.appid}:${cc}`) || []
    return {
      ...alert,
      price_history: points.map((p) => ({
        final_cents: p.final_cents,
        discount_percent: p.discount_percent,
        observed_at: p.observed_at,
      })),
    }
  })
}
