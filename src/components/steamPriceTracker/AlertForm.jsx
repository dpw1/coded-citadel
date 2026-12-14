import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  createAlert,
  currencyForCountry,
  currencySymbol,
  fetchPrice,
  formatAmountInput,
  formatMoney,
  getStoredCountry,
  getStoredEmail,
  getTurnstileSiteKey,
  localeForCountry,
  parseAmountToCents,
  sanitizeAmountInput,
  searchGames,
  setStoredCountry,
  setStoredEmail,
} from '../../lib/steamPriceTrackerApi'
import GameSearchInput from './GameSearchInput'

function defaultPriceThreshold(game) {
  if (game?.final_cents == null) return ''
  const halfUnits = Math.round(game.final_cents * 0.5 / 100)
  return String(Math.max(0, halfUnits) * 100)
}

function defaultDiscountThreshold(game) {
  if (game?.discount_percent) return String(Math.max(game.discount_percent + 5, 25))
  return '50'
}

function loadTurnstileScript() {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  if (window.__sptTurnstileLoader) return window.__sptTurnstileLoader
  window.__sptTurnstileLoader = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-spt-turnstile]')
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Turnstile failed to load')))
      return
    }
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.dataset.sptTurnstile = '1'
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Turnstile failed to load'))
    document.head.appendChild(s)
  })
  return window.__sptTurnstileLoader
}

function discountedCents(game, percent) {
  const pct = Number(percent)
  if (!Number.isFinite(pct) || pct <= 0) return null
  const base = game?.initial_cents ?? game?.final_cents
  if (base == null) return null
  return Math.round(base * (1 - pct / 100))
}

export default function AlertForm() {
  const siteKey = getTurnstileSiteKey()
  const [cc, setCc] = useState('US')
  const [game, setGame] = useState(null)
  const [kind, setKind] = useState('price')
  const [priceCents, setPriceCents] = useState('')
  const [priceText, setPriceText] = useState('')
  const [percentOff, setPercentOff] = useState('50')
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const turnstileBox = useRef(null)
  const turnstileId = useRef('')

  useEffect(() => {
    setEmail(getStoredEmail())
    const storedCc = getStoredCountry()
    if (storedCc) setCc(storedCc)
  }, [])

  useEffect(() => {
    if (!siteKey || !game) return undefined
    let cancelled = false
    void loadTurnstileScript().then(() => {
      if (cancelled || !turnstileBox.current || !window.turnstile) return
      if (turnstileId.current) {
        try {
          window.turnstile.remove(turnstileId.current)
        } catch {
          /* ignore */
        }
        turnstileId.current = ''
      }
      turnstileId.current = window.turnstile.render(turnstileBox.current, {
        sitekey: siteKey,
        action: 'spt-alert',
      })
    })
    return () => {
      cancelled = true
      if (turnstileId.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileId.current)
        } catch {
          /* ignore */
        }
      }
      turnstileId.current = ''
    }
  }, [siteKey, game?.appid])

  useEffect(() => {
    if (!game?.appid) return
    let cancelled = false
    const appid = game.appid
    async function refreshPrice() {
      try {
        const data = await fetchPrice(appid, cc)
        if (cancelled || !data.price) throw new Error('no price')
        applyPrice(data.price)
        return
      } catch {
        /* local Steam search fallback */
      }
      try {
        const data = await searchGames(String(appid), cc)
        const hit = data.items?.find((item) => item.appid === appid)
        if (!cancelled && hit) applyPrice(hit)
      } catch {
        /* keep current cents, new currency symbol */
      }
    }
    function applyPrice(p) {
      setGame((g) => (g && g.appid === p.appid ? { ...g, ...p } : g))
      if (p.final_cents != null) {
        const cents = defaultPriceThreshold(p)
        setPriceCents(cents)
        setPriceText(formatAmountInput(cents, localeForCountry(cc)))
      }
    }
    void refreshPrice()
    return () => {
      cancelled = true
    }
  }, [game?.appid, cc])

  function changeCountry(next) {
    setCc(next)
    setStoredCountry(next)
    const currency = currencyForCountry(next)
    setGame((g) => (g ? { ...g, currency, country_code: next } : g))
    setPriceText(formatAmountInput(priceCents, localeForCountry(next)))
  }

  function choosePrice() {
    setKind('price')
  }

  function chooseDiscount() {
    setKind('discount')
  }

  async function submit(extra = {}) {
    if (!game?.appid) return
    setBusy(true)
    setStatus(null)
    try {
      const body = {
        email,
        appid: game.appid,
        cc,
        kind,
        threshold: kind === 'price' ? Number(priceCents) : Number(percentOff),
        source: 'website',
        ...extra,
      }
      if (siteKey && window.turnstile && turnstileId.current) {
        body.turnstileToken = window.turnstile.getResponse(turnstileId.current) || undefined
      }
      const data = await createAlert(body)
      setStoredEmail(email)
      setStoredCountry(cc)
      setStatus(data)
    } catch (err) {
      setStatus({ error: err.message })
    } finally {
      setBusy(false)
      if (turnstileId.current && window.turnstile) {
        try {
          window.turnstile.reset(turnstileId.current)
        } catch {
          /* ignore */
        }
      }
    }
  }

  const currency = currencyForCountry(cc) || game?.currency || 'USD'
  const moneyLocale = localeForCountry(cc)
  const symbol = currencySymbol(currency, moneyLocale)
  const offCents = discountedCents(game, percentOff)
  const resultLine =
    kind === 'discount' && Number(percentOff) > 0
      ? `Email me when it’s ${percentOff}% off${offCents != null ? ` (${formatMoney(offCents, currency, moneyLocale)})` : ''}`
      : kind === 'price' && Number(priceCents) > 0
        ? `Email me when it’s ${formatMoney(Number(priceCents), currency, moneyLocale)} or less`
        : 'Email me when it hits'

  return (
    <form
      className={`CC__spt-form${game ? ' is-ready' : ''}`}
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <GameSearchInput
        cc={cc}
        onCountryChange={changeCountry}
        selected={game}
        onSelect={(item) => {
          setGame(item)
          setStatus(null)
          setKind('price')
          setPercentOff(defaultDiscountThreshold(item))
          if (item?.final_cents != null) {
            const cents = defaultPriceThreshold(item)
            setPriceCents(cents)
            setPriceText(formatAmountInput(cents, localeForCountry(cc)))
          }
        }}
        onClear={() => {
          setGame(null)
          setPriceCents('')
          setPriceText('')
          setPercentOff('50')
          setStatus(null)
        }}
      />

      {game ? (
        <div className="CC__spt-setup">
          <div className="CC__spt-choices" role="radiogroup" aria-label="When to email you">
            <div
              className={`CC__spt-choice${kind === 'price' ? ' is-on' : ''}`}
              onClick={choosePrice}
            >
              <div className="CC__spt-choice-line">
                <input
                  type="radio"
                  name="spt-kind"
                  checked={kind === 'price'}
                  onChange={choosePrice}
                  aria-label="Email me when this game is at this price or cheaper:"
                />
                <span>Email me when this game is at this price or cheaper:</span>
              </div>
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
                    onFocus={choosePrice}
                    onChange={(e) => {
                      choosePrice()
                      const next = sanitizeAmountInput(e.target.value, moneyLocale)
                      setPriceText(next)
                      setPriceCents(parseAmountToCents(next, moneyLocale))
                    }}
                    required={kind === 'price'}
                  />
                </div>
              </div>
            </div>

            <span className="CC__spt-choices-or" aria-hidden="true">
              or
            </span>

            <div
              className={`CC__spt-choice${kind === 'discount' ? ' is-on' : ''}`}
              onClick={chooseDiscount}
            >
              <div className="CC__spt-choice-line">
                <input
                  type="radio"
                  name="spt-kind"
                  checked={kind === 'discount'}
                  onChange={chooseDiscount}
                  aria-label="Alert when percent off"
                />
                <span>Email me when it’s</span>
              </div>
              <div className="CC__spt-choice-fields" onClick={(e) => e.stopPropagation()}>
                <input
                  className="CC__input CC__spt-inline CC__spt-inline--pct"
                  inputMode="numeric"
                  aria-label="Discount percent"
                  value={percentOff}
                  onFocus={chooseDiscount}
                  onChange={(e) => {
                    chooseDiscount()
                    setPercentOff(e.target.value.replace(/[^\d]/g, '').slice(0, 3))
                  }}
                  required={kind === 'discount'}
                />
                <span>% off</span>
                {offCents != null ? (
                  <em className="CC__spt-choice-eq">
                    ({formatMoney(offCents, currency, moneyLocale)})
                  </em>
                ) : null}
              </div>
            </div>
          </div>

          <p className="CC__spt-result" aria-live="polite">
            {resultLine}
          </p>

          <div className="CC__spt-mail">
            <input
              id="spt-email"
              className="CC__input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="Email"
              aria-label="Email"
            />
            <button className="CC__btn CC__btn--primary CC__spt-submit" type="submit" disabled={busy}>
              {busy ? 'Sending…' : 'Confirm'}
            </button>
            <p className="CC__spt-hint CC__spt-privacy-note">
              Privacy-friendly: you’ll receive emails exclusively when the price hits your target. Never
              promos, marketing, or anything else.
            </p>
            {siteKey ? <div className="CC__spt-turnstile" ref={turnstileBox} /> : null}
          </div>
        </div>
      ) : null}

      {status?.alreadyAtTarget ? (
        <p className="CC__spt-banner" role="status">
          It’s already there.{' '}
          <a href={status.storeUrl} target="_blank" rel="noreferrer">
            Open Steam
          </a>
        </p>
      ) : null}

      {status?.occupied && !status.alreadyAtTarget ? (
        <div className="CC__spt-banner" role="status">
          <p>{status.message || 'You’re at the alert limit.'}</p>
          <Link className="CC__spt-manage-link" to="/tools/steam-price-tracker/alerts">
            Manage on My alerts
          </Link>
        </div>
      ) : null}

      {status?.duplicate ? (
        <p className="CC__spt-banner" role="status">
          Already watching this. Change the target and send again.{' '}
          <Link className="CC__spt-manage-link" to="/tools/steam-price-tracker/alerts">
            Manage it on My alerts
          </Link>
        </p>
      ) : null}

      {status?.ok && !status.occupied && !status.alreadyAtTarget ? (
        <div className="CC__spt-banner" role="status">
          {status.immediate ? (
            <p>Watching. We’ll email {email}.</p>
          ) : (
            <p>
              Confirm <strong>{email}</strong> — the alert isn’t active yet.
            </p>
          )}
        </div>
      ) : null}

      {status?.error ? (
        <p className="CC__spt-error" role="alert">
          {status.error}
        </p>
      ) : null}
    </form>
  )
}
