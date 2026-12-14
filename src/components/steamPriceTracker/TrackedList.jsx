import { useState } from 'react'
import {
  currencyForCountry,
  formatAmountInput,
  formatMoney,
  humanCondition,
  localeForCountry,
  parseAmountToCents,
  sanitizeAmountInput,
} from '../../lib/steamPriceTrackerApi'

function statusLabel(status) {
  if (status === 'triggered') return 'Hit target'
  if (status === 'pending') return 'Confirm email'
  if (status === 'paused') return 'Paused'
  return 'Watching'
}

export default function TrackedList({ alerts, onDelete, onRearm, onUpdate, busyId }) {
  const [editing, setEditing] = useState('')
  const [draft, setDraft] = useState('')

  if (!alerts?.length) {
    return (
      <div className="CC__spt-empty">
        <p>No alerts yet.</p>
        <p className="CC__spt-hint">Track a game from the Steam price tracker page.</p>
      </div>
    )
  }

  return (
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
                    const cents = isPrice ? Number(parseAmountToCents(draft, locale)) : Number.parseFloat(draft)
                    if (!Number.isFinite(cents) || cents <= 0) return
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
                    {humanCondition(alert, { name, currency, locale })}
                  </p>
                  {price?.final_cents != null ? (
                    <p className="CC__spt-hint">Now {formatMoney(price.final_cents, currency, locale)}</p>
                  ) : null}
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
  )
}
