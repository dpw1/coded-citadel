import { formatMoney, humanCondition } from '../../lib/steamPriceTrackerApi'

export default function TrackedList({ alerts, onDelete, onRearm, busyId }) {
  if (!alerts?.length) {
    return <p className="CC__spt-hint">No alerts on this email yet.</p>
  }
  return (
    <ul className="CC__spt-list">
      {alerts.map((alert) => {
        const name = alert.apps?.name || `App ${alert.appid}`
        const img = alert.apps?.header_image
        const price = alert.app_prices
        return (
          <li key={alert.id} className="CC__card CC__spt-row">
            {img ? <img src={img} alt="" /> : null}
            <div className="CC__spt-row-body">
              <strong>{name}</strong>
              <p>{humanCondition(alert, { name, currency: price?.currency })}</p>
              <p className="CC__spt-hint">
                Status: {alert.status === 'triggered' ? 'triggered' : 'waiting'}
                {price?.final_cents != null
                  ? ` · now ${formatMoney(price.final_cents, price.currency)}`
                  : ''}
              </p>
              <div className="CC__spt-row-actions">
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
            </div>
          </li>
        )
      })}
    </ul>
  )
}
