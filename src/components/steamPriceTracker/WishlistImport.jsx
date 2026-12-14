import { useEffect, useMemo, useState } from 'react'
import { currencyForCountry, fetchWishlist, formatMoney, localeForCountry } from '../../lib/steamPriceTrackerApi'
import RegionSelect from './RegionSelect'

const PAGE_SIZE = 20

function definePricesLabel(n) {
  if (n === 1) return 'Define the price for 1 game'
  return `Define prices for ${n} games`
}

export default function WishlistImport({
  cc,
  onCountryChange,
  items,
  selectedIds,
  onItems,
  onSelectedIds,
  onContinue,
  onBack,
  step,
  onStepChange,
  url,
  onUrl,
}) {
  const [urlLocal, setUrlLocal] = useState('')
  const urlValue = url ?? urlLocal
  const setUrl = onUrl || setUrlLocal
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [guideOpen, setGuideOpen] = useState(false)

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) => (item.name || '').toLowerCase().includes(q))
  }, [items, filter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)
  const selectedCount = selectedIds.size

  async function load(e) {
    e.preventDefault?.()
    setLoading(true)
    setError('')
    setPage(0)
    try {
      const data = await fetchWishlist(urlValue, cc)
      const next = data.items || []
      onItems(next)
      onSelectedIds(new Set())
      if (!next.length) {
        setError('No games on that wishlist.')
        return
      }
      onStepChange(2)
    } catch (err) {
      onItems([])
      setError(err.message || 'Could not load that wishlist.')
    } finally {
      setLoading(false)
    }
  }

  function toggle(appid) {
    const next = new Set(selectedIds)
    if (next.has(appid)) next.delete(appid)
    else next.add(appid)
    onSelectedIds(next)
  }

  function togglePage() {
    const ids = visible.map((item) => item.appid)
    const allOn = ids.every((id) => selectedIds.has(id))
    const next = new Set(selectedIds)
    for (const id of ids) {
      if (allOn) next.delete(id)
      else next.add(id)
    }
    onSelectedIds(next)
  }

  const pageAllSelected = visible.length > 0 && visible.every((item) => selectedIds.has(item.appid))

  useEffect(() => {
    if (!guideOpen) return undefined
    function onKey(e) {
      if (e.key === 'Escape') setGuideOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [guideOpen])

  const guideModal = guideOpen ? (
    <div className="CC__spt-guide-overlay" role="presentation" onClick={() => setGuideOpen(false)}>
      <div
        className="CC__spt-guide-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="spt-wish-guide-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="CC__spt-guide-close"
          aria-label="Close"
          onClick={() => setGuideOpen(false)}
        >
          ×
        </button>
        <h2 id="spt-wish-guide-title" className="CC__spt-sr">
          How to find your Steam wishlist URL
        </h2>
        <img
          src="/steam-price-tracker/wishlist-share-guide.jpg"
          alt="Open Steam Wishlist, click Share, then Copy Link"
        />
      </div>
    </div>
  ) : null

  return (
    <div className="CC__spt-wish">
      {step === 1 ? (
        <div className="CC__spt-process">
          <div className="CC__spt-wish-load">
            <input
              className="CC__input CC__spt-search-input"
              value={urlValue}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void load(e)
                }
              }}
              placeholder="Paste wishlist or share link"
              aria-label="Steam wishlist URL"
              autoComplete="off"
            />
            <div className="CC__spt-wish-load-row">
              <RegionSelect value={cc} onChange={onCountryChange} />
              <button
                className="CC__btn CC__btn--primary"
                type="button"
                disabled={loading || !urlValue.trim()}
                onClick={load}
              >
                {loading ? 'Loading…' : 'Load'}
              </button>
            </div>
          </div>
          <p className="CC__spt-wish-guide-line">
            <a
              href="/steam-price-tracker/wishlist-share-guide.jpg"
              onClick={(e) => {
                e.preventDefault()
                setGuideOpen(true)
              }}
            >
              How to find my wishlist URL
            </a>
          </p>
          <p className="CC__spt-hint">
            Share link from Steam (includes <code>?st=</code>), or a public profile wishlist URL.
          </p>
          {error ? (
            <p className="CC__spt-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="button" className="CC__spt-wish-back" onClick={onBack}>
            Back to search
          </button>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="CC__spt-process">
          <h2 className="CC__spt-process-title">Select games</h2>
          <div className="CC__spt-wish-toolbar">
            <input
              className="CC__input"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value)
                setPage(0)
              }}
              placeholder="Search in this wishlist"
              aria-label="Search in this wishlist"
            />
            <div className="CC__spt-wish-toolbar-meta">
              <button type="button" className="CC__btn CC__btn--outline" onClick={togglePage}>
                {pageAllSelected
                  ? `Unselect all (${visible.length})`
                  : `Select all (${visible.length})`}
              </button>
              <span className="CC__spt-hint">
                {selectedCount} selected · {filtered.length} game{filtered.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <div className="CC__spt-wish-grid">
            {visible.map((item) => {
              const on = selectedIds.has(item.appid)
              return (
                <button
                  key={item.appid}
                  type="button"
                  className={`CC__spt-wish-card${on ? ' is-on' : ''}`}
                  onClick={() => toggle(item.appid)}
                  aria-pressed={on}
                >
                  <span className={`CC__spt-wish-check${on ? ' is-on' : ''}`} aria-hidden="true" />
                  {item.header_image ? <img src={item.header_image} alt="" /> : <span className="CC__spt-wish-ph" />}
                  <span className="CC__spt-wish-meta">
                    <strong>{item.name}</strong>
                    <small>
                      {item.is_free
                        ? 'Free'
                        : formatMoney(
                            item.final_cents,
                            currencyForCountry(cc) || item.currency,
                            localeForCountry(cc),
                          )}
                      {item.discount_percent ? ` · ${item.discount_percent}% off` : ''}
                    </small>
                  </span>
                </button>
              )
            })}
          </div>

          {pageCount > 1 ? (
            <div className="CC__spt-wish-pager">
              <button
                type="button"
                className="CC__btn CC__btn--outline"
                disabled={safePage <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Previous
              </button>
              <span>
                Page {safePage + 1} of {pageCount}
              </span>
              <button
                type="button"
                className="CC__btn CC__btn--outline"
                disabled={safePage >= pageCount - 1}
                onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              >
                Next
              </button>
            </div>
          ) : null}

          <div className="CC__spt-wish-actions">
            <button type="button" className="CC__btn CC__btn--outline" onClick={() => onStepChange(1)}>
              Return
            </button>
            <button
              type="button"
              className="CC__btn CC__btn--primary"
              disabled={!selectedCount}
              onClick={() => onContinue(items.filter((item) => selectedIds.has(item.appid)))}
            >
              {definePricesLabel(selectedCount)}
            </button>
          </div>
        </div>
      ) : null}

      {guideModal}
    </div>
  )
}
