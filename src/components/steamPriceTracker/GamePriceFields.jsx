import {
  currencyForCountry,
  currencySymbol,
  localeForCountry,
  percentOffFromTargetPrice,
  sanitizeWholeUnits,
  wholeUnitsToCents,
} from '../../lib/steamPriceTrackerApi'

export default function GamePriceFields({
  game,
  value,
  onChange,
  cc,
  compact = false,
}) {
  const currency = currencyForCountry(cc) || game?.currency || 'USD'
  const moneyLocale = localeForCountry(cc)
  const symbol = currencySymbol(currency, moneyLocale)
  const priceText = value?.text || ''
  const cents = value?.cents
  const percentOff = percentOffFromTargetPrice(game, cents)

  return (
    <div
      className={`CC__spt-price-target${compact ? ' CC__spt-price-target--compact' : ''}`}
      role="group"
      aria-label={`Target price for ${game?.name || 'this game'}`}
    >
      {!compact ? (
        <p className="CC__spt-price-target-label">
          We’ll email you when the game hits this price - or goes lower.
        </p>
      ) : null}
      <div className="CC__spt-choice-fields" onClick={(e) => e.stopPropagation()}>
        <div className="CC__spt-money">
          <span className="CC__spt-money-ccy" aria-hidden="true">
            {symbol}
          </span>
          <input
            className="CC__input CC__spt-inline"
            inputMode="numeric"
            pattern="[0-9]*"
            aria-label={`Target price in ${currency}`}
            value={priceText}
            required
            onChange={(e) => {
              const next = sanitizeWholeUnits(e.target.value)
              onChange({
                ...value,
                kind: 'price',
                text: next,
                cents: wholeUnitsToCents(next),
              })
            }}
          />
        </div>
        {cents !== '' && cents != null && Number(cents) === 0 ? (
          <span className="CC__spt-choice-pct" aria-live="polite">
            (free)
          </span>
        ) : percentOff != null ? (
          <span className="CC__spt-choice-pct" aria-live="polite">
            ({percentOff}% off)
          </span>
        ) : null}
      </div>
    </div>
  )
}