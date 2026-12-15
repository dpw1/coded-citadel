import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  createAlert,
  currencyForCountry,
  fetchPrice,
  formatWholeUnits,
  formatMoney,
  getGameTarget,
  getGameTargetsCache,
  getStoredCountry,
  getStoredEmail,
  getStoredManageToken,
  getTurnstileSiteKey,
  getWishlistCache,
  listAlerts,
  localeForCountry,
  sanitizeWholeUnits,
  searchGames,
  setGameTarget,
  setGameTargetsCache,
  setStoredCountry,
  setStoredEmail,
  setWishlistCache,
} from '../../lib/steamPriceTrackerApi'
import GameSearchInput from './GameSearchInput'
import GamePriceFields from './GamePriceFields'
import RegionSelect from './RegionSelect'
import WishlistImport from './WishlistImport'
import WishlistStepper from './WishlistStepper'

function isLiveAlert(alert) {
  return alert.status === 'pending' || alert.status === 'active' || alert.status === 'paused'
}

function alertPriceLabel(alert, currency, locale) {
  if (alert.kind === 'discount') return `${alert.threshold_percent}% off`
  if (Number(alert.threshold_cents) === 0) return 'Free'
  return formatMoney(alert.threshold_cents, currency, locale)
}

function defaultPriceThreshold(game) {
  if (game?.final_cents == null) return ''
  const halfUnits = Math.round(game.final_cents * 0.5 / 100)
  return String(Math.max(0, halfUnits) * 100)
}

function defaultDiscountThreshold(game) {
  if (game?.discount_percent) return String(Math.max(game.discount_percent + 5, 25))
  return '50'
}

function defaultAlertTarget(game, locale) {
  const cents = defaultPriceThreshold(game)
  return {
    kind: 'price',
    cents,
    text: cents === '' ? '' : formatWholeUnits(cents),
    percentOff: defaultDiscountThreshold(game),
  }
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

export default function AlertForm() {
  const navigate = useNavigate()
  const siteKey = getTurnstileSiteKey()
  const [draft] = useState(() => getWishlistCache() || {})
  const [cc, setCc] = useState('US')
  const [mode, setMode] = useState(draft.mode === 'wishlist' ? 'wishlist' : 'search')
  const [game, setGame] = useState(() => {
    if (draft.step >= 3 && Array.isArray(draft.items) && Array.isArray(draft.selectedIds)) {
      return draft.items.find((item) => draft.selectedIds.includes(item.appid)) || null
    }
    return null
  })
  const [pickedGames, setPickedGames] = useState(() => {
    if (draft.step >= 3 && Array.isArray(draft.items) && Array.isArray(draft.selectedIds)) {
      return draft.items.filter((item) => draft.selectedIds.includes(item.appid))
    }
    return []
  })
  const [wishUrl, setWishUrl] = useState(draft.url || '')
  const [wishItems, setWishItems] = useState(() => (Array.isArray(draft.items) ? draft.items : []))
  const [wishSelected, setWishSelected] = useState(
    () => new Set(Array.isArray(draft.selectedIds) ? draft.selectedIds : []),
  )
  const [wishStep, setWishStep] = useState(draft.step || 1)
  const [kind, setKind] = useState('price')
  const [priceCents, setPriceCents] = useState('')
  const [priceText, setPriceText] = useState('')
  const [percentOff, setPercentOff] = useState('50')
  const [targets, setTargets] = useState(() => getGameTargetsCache())
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const turnstileBox = useRef(null)
  const turnstileId = useRef('')
  const turnstileTokenRef = useRef('')

  function rememberTurnstileToken(token) {
    turnstileTokenRef.current = token || ''
  }

  function waitForTurnstileToken(ms = 12000) {
    return new Promise((resolve, reject) => {
      const started = Date.now()
      const tick = () => {
        const fromWidget =
          (turnstileId.current && window.turnstile?.getResponse?.(turnstileId.current)) || ''
        const token = turnstileTokenRef.current || fromWidget
        if (token) {
          rememberTurnstileToken(token)
          resolve(token)
          return
        }
        if (Date.now() - started >= ms) {
          reject(new Error('Please complete the security check, then try again.'))
          return
        }
        window.setTimeout(tick, 150)
      }
      tick()
    })
  }

  useEffect(() => {
    setEmail(getStoredEmail())
    const storedCc = getStoredCountry()
    if (storedCc) setCc(storedCc)
  }, [])

  useEffect(() => {
    setWishlistCache({
      url: wishUrl,
      items: wishItems,
      selectedIds: [...wishSelected],
      step: wishStep,
      mode,
    })
  }, [wishUrl, wishItems, wishSelected, wishStep, mode])

  useEffect(() => {
    if (!siteKey || (!game && !(mode === 'wishlist' && wishStep === 4))) return undefined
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
      rememberTurnstileToken('')
      turnstileId.current = window.turnstile.render(turnstileBox.current, {
        sitekey: siteKey,
        action: 'spt-alert',
        appearance: 'always',
        callback: (token) => rememberTurnstileToken(token),
        'expired-callback': () => rememberTurnstileToken(''),
        'timeout-callback': () => rememberTurnstileToken(''),
        'error-callback': () => rememberTurnstileToken(''),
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
  }, [siteKey, game?.appid, pickedGames.length, mode, wishStep])

  useEffect(() => {
    const games = pickedGames.length ? pickedGames : game ? [game] : []
    if (!games.length) return undefined
    let cancelled = false
    const locale = localeForCountry(cc)
    async function refreshOne(appid) {
      try {
        const data = await fetchPrice(appid, cc)
        if (data.price) return data.price
      } catch {
        /* fall through */
      }
      try {
        const data = await searchGames(String(appid), cc)
        return data.items?.find((item) => item.appid === appid) || null
      } catch {
        return null
      }
    }
    void Promise.all(games.map((g) => refreshOne(g.appid))).then((quotes) => {
      if (cancelled) return
      const byId = new Map(quotes.filter(Boolean).map((p) => [p.appid, p]))
      setPickedGames((list) =>
        list.map((g) => (byId.get(g.appid) ? { ...g, ...byId.get(g.appid) } : g)),
      )
      setGame((g) => (g && byId.get(g.appid) ? { ...g, ...byId.get(g.appid) } : g))
      if (games.length === 1) {
        const cached = getGameTarget(games[0].appid)
        if (cached) {
          setKind(cached.kind || 'price')
          setPriceCents(cached.cents ?? '')
          setPriceText(formatWholeUnits(cached.cents) || sanitizeWholeUnits(cached.text) || '')
          if (cached.percentOff != null) setPercentOff(cached.percentOff)
        } else {
          const p = byId.get(games[0].appid)
          if (p?.final_cents != null) {
            const cents = defaultPriceThreshold(p)
            setPriceCents(cents)
            setPriceText(formatWholeUnits(cents))
          }
        }
      } else {
        setTargets((prev) => {
          const next = { ...prev }
          for (const g of games) {
            if (next[g.appid]?.text || next[g.appid]?.percentOff || getGameTarget(g.appid)) {
              if (!next[g.appid] && getGameTarget(g.appid)) next[g.appid] = getGameTarget(g.appid)
              continue
            }
            const p = byId.get(g.appid) || g
            next[g.appid] = defaultAlertTarget(p, locale)
          }
          return next
        })
      }
    })
    return () => {
      cancelled = true
    }
  }, [game?.appid, pickedGames.map((g) => g.appid).join(','), cc])

  function changeCountry(next) {
    setCc(next)
    setStoredCountry(next)
    const currency = currencyForCountry(next)
    setGame((g) => (g ? { ...g, currency, country_code: next } : g))
    setPickedGames((list) => list.map((g) => ({ ...g, currency, country_code: next })))
    const loc = localeForCountry(next)
    setTargets((prev) => {
      const mapped = {}
      for (const [id, t] of Object.entries(prev)) {
        mapped[id] = {
          ...t,
          text: t.cents === '' || t.cents == null ? t.text : formatWholeUnits(t.cents),
        }
      }
      return mapped
    })
    setPriceText(formatWholeUnits(priceCents))
  }

  async function submit(extra = {}) {
    let games = pickedGames.length ? pickedGames : game ? [game] : []
    if (!games.length) return
    setBusy(true)
    setStatus(null)
    try {
      const token = getStoredManageToken()
      const typedMail = (email || '').trim().toLowerCase()
      let accountAlerts = []
      let sameAccount = false
      if (token) {
        try {
          const data = await listAlerts(token)
          const account = String(data.email || '').trim().toLowerCase()
          sameAccount = Boolean(account && typedMail && account === typedMail)
          if (sameAccount) accountAlerts = (data.alerts || []).filter(isLiveAlert)
        } catch {
          sameAccount = false
        }
      }
      if (sameAccount && !extra.allowAnother) {
        const wishlist = mode === 'wishlist'
        const matches = games
          .map((g) => {
            const t = targets[g.appid]
            const cents = Number(wishlist && t ? t.cents : priceCents)
            const alertsForGame = accountAlerts.filter((a) => Number(a.appid) === Number(g.appid))
            return alertsForGame.length ? { game: g, alerts: alertsForGame, cents } : null
          })
          .filter(Boolean)
        if (matches.length) {
          setStatus({ existing: matches })
          return
        }
      }
      if (sameAccount && extra.allowAnother) {
        const wishlist = mode === 'wishlist'
        games = games.filter((g) => {
          const t = targets[g.appid]
          const cents = Number(wishlist && t ? t.cents : priceCents)
          return !accountAlerts.some(
            (a) =>
              Number(a.appid) === Number(g.appid) &&
              a.kind !== 'discount' &&
              Number(a.threshold_cents) === cents,
          )
        })
        if (!games.length) {
          setStatus({ error: 'You already have an alert at that price. Edit it from My alerts.' })
          return
        }
      }
      let last = null
      let created = 0
      let turnstileToken = extra.turnstileToken
      if (siteKey && !turnstileToken) {
        turnstileToken = await waitForTurnstileToken()
      }
      for (let i = 0; i < games.length; i += 1) {
        const g = games[i]
        const t = targets[g.appid]
        const useRow = Boolean(t) && games.length >= 1 && mode === 'wishlist'
        const body = {
          email,
          appid: g.appid,
          cc,
          kind: 'price',
          threshold: Number(useRow ? t.cents : priceCents),
          source: 'website',
          ...extra,
        }
        if (i === 0 && turnstileToken) body.turnstileToken = turnstileToken
        last = await createAlert(body)
        if (last?.ok && !last.occupied && !last.alreadyAtTarget) created += 1
        if (last?.occupied) break
      }
      setStoredEmail(email)
      setStoredCountry(cc)
      const ok = last?.ok && !last.occupied && !last.alreadyAtTarget
      const n = games.length > 1 ? created : ok ? 1 : 0
      if (n > 0 && ok) {
        const qs = new URLSearchParams({ success: 'true' })
        if (games[0]?.name) qs.set('game', games[0].name)
        if (n > 1) qs.set('count', String(n))
        navigate(`/tools/steam-price-tracker/alerts?${qs}`)
        return
      }
      setStatus(
        games.length > 1
          ? { ...last, ok: true, created, total: games.length }
          : last,
      )
    } catch (err) {
      setStatus({ error: err.message })
    } finally {
      setBusy(false)
      rememberTurnstileToken('')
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
  const wishPricing = mode === 'wishlist' && wishStep === 3 && pickedGames.length > 0
  const wishEmail = mode === 'wishlist' && wishStep === 4 && pickedGames.length > 0
  const watchingMany = wishPricing
  const resultLine = watchingMany || wishEmail
    ? 'We’ll email you when a game hits the price you chose - or goes lower.'
    : Number(priceCents) > 0
      ? `We’ll email you when the game hits ${formatMoney(Number(priceCents), currency, moneyLocale)} - or goes lower.`
      : 'We’ll email you when the game hits your price - or goes lower.'
  const ready = Boolean(game) || pickedGames.length > 0

  return (
    <form
      className={`CC__spt-form${ready ? ' is-ready' : ''}`}
      onSubmit={(e) => {
        e.preventDefault()
        if (mode === 'wishlist' && wishStep !== 4) return
        void submit()
      }}
    >
      <div className="CC__spt-modes" role="tablist" aria-label="How to add games">
        <button
          type="button"
          className={mode === 'search' ? 'is-on' : undefined}
          aria-selected={mode === 'search'}
          onClick={() => {
            setMode('search')
            setPickedGames(game ? [game] : [])
            setStatus(null)
          }}
        >
          Search a game
        </button>
        <button
          type="button"
          className={mode === 'wishlist' ? 'is-on' : undefined}
          aria-selected={mode === 'wishlist'}
          onClick={() => {
            setMode('wishlist')
            if (wishStep < 1) setWishStep(1)
            setGame(null)
            setPickedGames([])
            setStatus(null)
          }}
        >
          Import wishlist
        </button>
      </div>

      {mode === 'wishlist' ? (
        <WishlistStepper
          step={wishStep}
          maxReachable={
            (pickedGames.length || wishSelected.size) && wishStep >= 3
              ? 4
              : pickedGames.length || wishSelected.size
                ? 3
                : wishItems.length
                  ? 2
                  : 1
          }
          onGoTo={(n) => {
            if (n >= 3) {
              const games = pickedGames.length
                ? pickedGames
                : wishItems.filter((item) => wishSelected.has(item.appid))
              if (!games.length) return
              setPickedGames(games)
              setGame(games[0] || null)
            }
            setWishStep(n)
            setStatus(null)
          }}
        />
      ) : null}

      {mode === 'wishlist' && wishStep < 3 ? (
        <WishlistImport
          cc={cc}
          onCountryChange={changeCountry}
          items={wishItems}
          selectedIds={wishSelected}
          onItems={setWishItems}
          onSelectedIds={setWishSelected}
          url={wishUrl}
          onUrl={setWishUrl}
          step={wishStep}
          onStepChange={setWishStep}
          onBack={() => {
            setMode('search')
            setWishStep(1)
          }}
          onContinue={(games) => {
            const locale = localeForCountry(cc)
            setPickedGames(games)
            setGame(games[0] || null)
            setStatus(null)
            setKind('price')
            setPercentOff('50')
            const map = {}
            for (const g of games) map[g.appid] = getGameTarget(g.appid) || defaultAlertTarget(g, locale)
            setTargets(map)
            setGameTargetsCache(map)
            setWishStep(3)
          }}
        />
      ) : null}

      {mode === 'search' ? (
        <GameSearchInput
          cc={cc}
          onCountryChange={changeCountry}
          selected={game}
          onSelect={(item) => {
            setGame(item)
            setPickedGames(item ? [item] : [])
            setStatus(null)
            const cached = item ? getGameTarget(item.appid) : null
            if (cached) {
              setKind(cached.kind || 'price')
              setPriceCents(cached.cents ?? '')
              setPriceText(formatWholeUnits(cached.cents) || sanitizeWholeUnits(cached.text) || '')
              setPercentOff(cached.percentOff || defaultDiscountThreshold(item))
            } else {
              setKind('price')
              setPercentOff(defaultDiscountThreshold(item))
              if (item?.final_cents != null) {
                const cents = defaultPriceThreshold(item)
                setPriceCents(cents)
                setPriceText(formatWholeUnits(cents))
              }
            }
          }}
          onClear={() => {
            setGame(null)
            setPickedGames([])
            setTargets({})
            setPriceCents('')
            setPriceText('')
            setPercentOff('50')
            setStatus(null)
          }}
        />
      ) : null}

      {watchingMany ? (
        <div className="CC__spt-setup">
          <div className="CC__spt-picked CC__spt-picked--many">
            <div className="CC__spt-picked-copy">
              <strong>
                Set prices for {pickedGames.length} {pickedGames.length === 1 ? 'game' : 'games'}
              </strong>
              <span>
                We’ll email you when a game hits the price you choose - or goes lower.
              </span>
            </div>
            <RegionSelect value={cc} onChange={changeCountry} />
          </div>
          <ul className="CC__spt-wish-price-list">
            {pickedGames.map((g) => (
              <li key={g.appid} className="CC__spt-wish-price-row">
                <div className="CC__spt-wish-price-head">
                  {g.header_image ? <img src={g.header_image} alt="" /> : <span className="CC__spt-wish-ph" />}
                  <div className="CC__spt-wish-target-copy">
                    <strong>{g.name}</strong>
                    <small>
                      Now {g.is_free ? 'Free' : formatMoney(g.final_cents, currency, moneyLocale)}
                      {g.discount_percent ? ` · ${g.discount_percent}% off` : ''}
                    </small>
                  </div>
                </div>
                <GamePriceFields
                  game={g}
                  cc={cc}
                  compact
                  name={`spt-kind-${g.appid}`}
                  value={targets[g.appid] || defaultAlertTarget(g, moneyLocale)}
                  onChange={(next) => {
                    setTargets((prev) => ({ ...prev, [g.appid]: next }))
                    setGameTarget(g.appid, next)
                  }}
                />
              </li>
            ))}
          </ul>
          <p className="CC__spt-result" aria-live="polite">
            {resultLine}
          </p>
          <button
            type="button"
            className="CC__btn CC__btn--primary"
            onClick={() => {
              setWishStep(4)
              setStatus(null)
            }}
          >
            Add email
          </button>
        </div>
      ) : null}

      {wishEmail ? (
        <div className="CC__spt-setup">
          <p className="CC__spt-result" aria-live="polite">
            {resultLine}
          </p>
          <div className="CC__spt-mail">
            <input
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
              {busy
                ? 'Sending…'
                : pickedGames.length === 1
                  ? 'Watch 1 game'
                  : `Watch ${pickedGames.length} games`}
            </button>
            <p className="CC__spt-hint CC__spt-privacy-note">
              Privacy-friendly: you’ll receive emails exclusively when the price hits your target. Never
              promos, marketing, or anything else.
            </p>
            {siteKey ? <div className="CC__spt-turnstile" ref={turnstileBox} /> : null}
          </div>
        </div>
      ) : null}

      {mode === 'search' && game ? (
        <div className="CC__spt-setup">
          <GamePriceFields
            game={game}
            cc={cc}
            name="spt-kind"
            value={{
              kind,
              text: priceText,
              cents: priceCents,
              percentOff,
            }}
            onChange={(next) => {
              setKind('price')
              setPriceText(next.text ?? priceText)
              setPriceCents(next.cents ?? priceCents)
              if (game?.appid) setGameTarget(game.appid, next)
            }}
          />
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
              {busy ? 'Sending…' : 'Send'}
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

      {status?.existing?.length ? (
        <div className="CC__spt-banner" role="status">
          {status.existing.map((match) => {
            const labels = [...new Set(match.alerts.map((a) => alertPriceLabel(a, currency, moneyLocale)))]
            const nextLabel =
              Number(match.cents) === 0 ? 'Free' : formatMoney(match.cents, currency, moneyLocale)
            const samePrice = match.alerts.some(
              (a) => a.kind !== 'discount' && Number(a.threshold_cents) === Number(match.cents),
            )
            return (
              <div key={match.game.appid} className="CC__spt-existing">
                <p>
                  You’re already watching <strong>{match.game.name}</strong> at {labels.join(', ')}.
                </p>
                {samePrice ? (
                  <p>That’s the same price as this alert.</p>
                ) : (
                  <p>Want another alert at {nextLabel}, or edit the one you have?</p>
                )}
                <div className="CC__spt-banner-actions">
                  {samePrice ? null : (
                    <button
                      type="button"
                      className="CC__btn CC__btn--primary"
                      disabled={busy}
                      onClick={() => void submit({ allowAnother: true })}
                    >
                      Add another at {nextLabel}
                    </button>
                  )}
                  <Link
                    className="CC__btn CC__btn--outline"
                    to={`/tools/steam-price-tracker/alerts?edit=${match.alerts[0].id}`}
                  >
                    Edit existing
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      ) : null}

      {status?.ok && !status.occupied && !status.alreadyAtTarget ? (
        <div className="CC__spt-banner" role="status">
          {status.created != null && status.total > 1 ? (
            <p>
              Set up {status.created} of {status.total} games. Confirm <strong>{email}</strong> if
              asked - alerts are not active until you click the link.
            </p>
          ) : status.immediate ? (
            <p>Watching. We’ll email {email}.</p>
          ) : (
            <p>
              Confirm <strong>{email}</strong> - the alert isn’t active yet.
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
