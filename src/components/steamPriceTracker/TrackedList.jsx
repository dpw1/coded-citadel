import { lazy, Suspense, useEffect, useState } from 'react'
import {
  currencyForCountry,
  formatAmountInput,
  formatMoney,
  localeForCountry,
  parseAmountToCents,
  sanitizeAmountInput,
  summarizePriceHistory,
} from '../../lib/steamPriceTrackerApi'
const SptPriceHistoryModal = lazy(() => import('./SptPriceHistoryModal'))

function statusLabel(status) {
  if (status === 'triggered') return 'Hit target'
  if (status === 'pending') return 'Confirm email'
  if (status === 'paused') return 'Paused'
  return 'Watching'
}

export default function TrackedList({ alerts, onDelete, onRearm, onUpdate, busyId, loading, initialEdit }) {
  const [editing, setEditing] = useState('')
  const [draft, setDraft] = useState('')
  const [historyAlert, setHistoryAlert] = useState(null)

  useEffect(() => {
    if (!initialEdit || !alerts?.length) return
    const alert = alerts.find((a) => a.id === initialEdit)
    if (!alert) return
    setEditing(alert.id)
    const isPrice = alert.kind !== 'discount'
    setDraft(
      isPrice
        ? formatAmountInput(alert.threshold_cents, localeForCountry(alert.country_code))
        : String(alert.threshold_percent ?? ''),
    )
  }, [initialEdit, alerts])

  if (loading) {
    return (
      <ul className="CC__spt-list" aria-busy="true" aria-label="Loading alerts">
        {[0, 1, 2].map((i) => (
          <li key={i} className="CC__spt-row CC__spt-row--skeleton">
            <div className="CC__skeleton CC__spt-skel-art" />
            <div className="CC__spt-row-body">
              <div className="CC__skeleton CC__spt-skel-line CC__spt-skel-line--title" />
              <div className="CC__skeleton CC__spt-skel-line" />
              <div className="CC__skeleton CC__spt-skel-line CC__spt-skel-line--short" />
            </div>
          </li>
        ))}
      </ul>
    )
  }

  if (!alerts?.length) {
    return (
      <div className="CC__spt-empty">
        <p>No alerts yet.</p>
        <p className="CC__spt-hint">Track a game from the Steam price tracker page.</p>
      </div>
    )
  }

  const historyCurrency =
    historyAlert &&
    ((Array.isArray(historyAlert.app_prices) ? historyAlert.app_prices[0] : historyAlert.app_prices)
      ?.currency ||
      currencyForCountry(historyAlert.country_code))

  return (
    <>
    <ul className="CC__spt-list">
      {alerts.map((alert) => {
        const name = alert.apps?.name || `App ${alert.appid}`
        const img = alert.apps?.header_image
        const price = Array.isArray(alert.app_prices) ? alert.app_prices[0] : alert.app_prices
        const currency = price?.currency || currencyForCountry(alert.country_code)
        const locale = localeForCountry(alert.country_code)
        const isEdit = editing === alert.id
        const isPrice = alert.kind !== 'discount'
        const currentVal = isPrice
          ? formatAmountInput(alert.threshold_cents, locale)
          : String(alert.threshold_percent ?? '')
        const history = summarizePriceHistory(alert.price_history, alert.created_at)
        return (
          <li key={alert.id} className="CC__spt-row">
            {img ? <img src={img} alt="" /> : <div className="CC__spt-row-ph" aria-hidden="true" />}
            <div className="CC__spt-row-body">
              <a
                className="CC__spt-row-head"
                href={`https://steamdb.info/app/${alert.appid}/`}
                target="_blank"
                rel="noreferrer"
              >
                <strong>{name}</strong>
                <span className={`CC__spt-pill CC__spt-pill--${alert.status}`}>{statusLabel(alert.status)}</span>
              </a>
              {isEdit ? (
                <form
                  className="CC__spt-edit"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const cents = isPrice
                      ? Number(parseAmountToCents(draft, locale))
                      : Number.parseFloat(draft)
                    if (!Number.isFinite(cents) || cents < 0) return
                    void onUpdate(alert.id, {
                      kind: isPrice ? 'price' : 'discount',
                      threshold: isPrice ? cents : Math.round(cents),
                    }).then(() => setEditing(''))
                  }}
                >
                  <label>
                    {isPrice ? `Target (${currency})` : 'Percent off'}
                    <input
                      className="CC__input"
                      inputMode="decimal"
                      value={draft}
                      onChange={(e) =>
                        setDraft(isPrice ? sanitizeAmountInput(e.target.value, locale) : e.target.value)
                      }
                      autoFocus
                    />
                  </label>
                  <div className="CC__spt-row-actions">
                    <button className="CC__btn CC__btn--primary" type="submit" disabled={busyId === alert.id}>
                      Save
                    </button>
                    <button
                      className="CC__btn CC__btn--outline"
                      type="button"
                      onClick={() => setEditing('')}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <p className="CC__spt-row-cond">
                    <span>
                      Notify me at:{' '}
                      {isPrice
                        ? Number(alert.threshold_cents) === 0
                          ? 'Free'
                          : formatMoney(alert.threshold_cents, currency, locale)
                        : `${alert.threshold_percent}% off`}
                    </span>
                    <span>
                      Now:{' '}
                      {price?.is_free || price?.final_cents === 0
                        ? 'Free'
                        : price?.final_cents != null
                          ? formatMoney(price.final_cents, currency, locale)
                          : '-'}
                    </span>
                    {history.changeCount > 0 ? (
                      <button
                        type="button"
                        className={`CC__spt-changes${
                          history.lastMove === 'better'
                            ? ' CC__spt-changes--better'
                            : history.lastMove === 'worse'
                              ? ' CC__spt-changes--worse'
                              : ''
                        }`}
                        aria-haspopup="dialog"
                        aria-label={`${history.changeCount} price change${history.changeCount === 1 ? '' : 's'}${
                          history.lastMove === 'better'
                            ? ', last change was better'
                            : history.lastMove === 'worse'
                              ? ', last change was worse'
                              : ''
                        }`}
                        onClick={() => setHistoryAlert(alert)}
                      >
                        Changes ({history.changeCount})
                        {history.lastMove === 'better'
                          ? ' · better'
                          : history.lastMove === 'worse'
                            ? ' · worse'
                            : ''}
                      </button>
                    ) : null}
                  </p>
                  <div className="CC__spt-row-actions">
                    <button
                      type="button"
                      className="CC__btn CC__btn--outline"
                      disabled={busyId === alert.id}
                      onClick={() => {
                        setEditing(alert.id)
                        setDraft(currentVal)
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="CC__btn CC__btn--outline"
                      disabled={busyId === alert.id}
                      onClick={() => onDelete(alert.id)}
                    >
                      Delete
                    </button>
                    {alert.status === 'triggered' ? (
                      <button
                        type="button"
                        className="CC__btn CC__btn--primary"
                        disabled={busyId === alert.id}
                        onClick={() => onRearm(alert.id)}
                      >
                        Watch again
                      </button>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          </li>
        )
      })}
    </ul>
    {historyAlert ? (
      <Suspense fallback={null}>
        <SptPriceHistoryModal
          alert={historyAlert}
          currency={historyCurrency}
          locale={localeForCountry(historyAlert.country_code)}
          onClose={() => setHistoryAlert(null)}
        />
      </Suspense>
    ) : null}
    </>
  )
}
