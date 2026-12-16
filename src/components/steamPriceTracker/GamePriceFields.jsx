import {
  currencyForCountry,
  currencySymbol,
  localeForCountry,
  centsFromPercentOff,
  formatAmountInput,
  percentOffFromTargetPrice,
  parseAmountToCents,
  sanitizeAmountInput,
  sanitizePercentOff,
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
  const derivedPct = percentOffFromTargetPrice(game, cents)
  const percentText =
    value?.percentOff != null && value.percentOff !== ''
      ? String(value.percentOff)
      : derivedPct != null
        ? String(derivedPct)
        : ''

  function emit(next) {
    onChange({ kind: 'price', ...value, ...next })
  }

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
            inputMode="decimal"
            aria-label={`Target price in ${currency}`}
            value={priceText}
            required
            onChange={(e) => {
              const next = sanitizeAmountInput(e.target.value, moneyLocale)
              const nextCents = parseAmountToCents(next, moneyLocale)
              const pct = percentOffFromTargetPrice(game, nextCents)
              emit({
                text: next,
                cents: nextCents,
                percentOff: pct == null ? '' : String(pct),
              })
            }}
            onBlur={() => {
              if (cents === '' || cents == null) return
              emit({ text: formatAmountInput(cents, moneyLocale) })
            }}
          />
        </div>
        <span className="CC__spt-choices-or">or</span>
        <div className="CC__spt-pct">
          <input
            className="CC__input CC__spt-inline CC__spt-inline--pct"
            inputMode="numeric"
            pattern="[0-9]*"
            aria-label="Percent off"
            value={percentText}
            onChange={(e) => {
              const pct = sanitizePercentOff(e.target.value)
              const nextCents = centsFromPercentOff(game, pct)
              emit({
                percentOff: pct,
                cents: nextCents,
                text: nextCents === '' ? priceText : formatAmountInput(nextCents, moneyLocale),
              })
            }}
          />
          <span className="CC__spt-pct-suffix">% off</span>
        </div>
      </div>
    </div>
  )
}
