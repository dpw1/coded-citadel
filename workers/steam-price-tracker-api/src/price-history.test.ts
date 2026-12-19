import { describe, expect, it } from 'vitest'
import {
  attachPriceHistory,
  decidePriceHistoryWrite,
  priceChangeCount,
  priceSnapshotChanged,
} from './price-history'

describe('priceSnapshotChanged', () => {
  it('treats a missing previous snapshot as a change', () => {
    expect(priceSnapshotChanged(null, { final_cents: 1999, discount_percent: 0 })).toBe(true)
  })

  it('ignores identical price and discount', () => {
    expect(
      priceSnapshotChanged(
        { final_cents: 1999, discount_percent: 10 },
        { final_cents: 1999, discount_percent: 10 },
      ),
    ).toBe(false)
  })

  it('detects price or discount moves', () => {
    expect(
      priceSnapshotChanged(
        { final_cents: 1999, discount_percent: 0 },
        { final_cents: 999, discount_percent: 0 },
      ),
    ).toBe(true)
    expect(
      priceSnapshotChanged(
        { final_cents: 1999, discount_percent: 0 },
        { final_cents: 1999, discount_percent: 50 },
      ),
    ).toBe(true)
  })
})

describe('decidePriceHistoryWrite', () => {
  it('skips rows with no price', () => {
    expect(decidePriceHistoryWrite(null, { final_cents: null, discount_percent: 0 })).toEqual({
      type: 'none',
    })
  })

  it('seeds the first observed price', () => {
    expect(decidePriceHistoryWrite(null, { final_cents: 5999, discount_percent: 0 })).toEqual({
      type: 'seed',
      point: { final_cents: 5999, discount_percent: 0 },
    })
  })

  it('does nothing when the price is unchanged', () => {
    expect(
      decidePriceHistoryWrite(
        { final_cents: 5999, discount_percent: 0, checked_at: '2026-01-01T00:00:00.000Z' },
        { final_cents: 5999, discount_percent: 0 },
      ),
    ).toEqual({ type: 'none' })
  })

  it('records a change and keeps the previous price for backfill', () => {
    const prev = { final_cents: 5999, discount_percent: 0, checked_at: '2026-01-01T00:00:00.000Z' }
    expect(decidePriceHistoryWrite(prev, { final_cents: 2999, discount_percent: 50 })).toEqual({
      type: 'change',
      seedPrevious: prev,
      point: { final_cents: 2999, discount_percent: 50 },
    })
  })
})

describe('priceChangeCount', () => {
  it('counts points after the starting price', () => {
    expect(priceChangeCount([])).toBe(0)
    expect(priceChangeCount([{ final_cents: 10 }])).toBe(0)
    expect(priceChangeCount([{ final_cents: 10 }, { final_cents: 8 }])).toBe(1)
  })
})

describe('attachPriceHistory', () => {
  it('groups history by app and region', () => {
    const alerts = [
      { id: 'a', appid: 1, country_code: 'US' },
      { id: 'b', appid: 1, country_code: 'BR' },
    ]
    const attached = attachPriceHistory(alerts, [
      {
        appid: 1,
        country_code: 'US',
        final_cents: 1999,
        discount_percent: 0,
        observed_at: '2026-01-01T00:00:00.000Z',
      },
      {
        appid: 1,
        country_code: 'US',
        final_cents: 999,
        discount_percent: 50,
        observed_at: '2026-02-01T00:00:00.000Z',
      },
      {
        appid: 1,
        country_code: 'BR',
        final_cents: 8900,
        discount_percent: 0,
        observed_at: '2026-01-01T00:00:00.000Z',
      },
    ])
    expect(attached[0].price_history).toHaveLength(2)
    expect(attached[1].price_history).toHaveLength(1)
    expect(priceChangeCount(attached[0].price_history)).toBe(1)
  })
})
