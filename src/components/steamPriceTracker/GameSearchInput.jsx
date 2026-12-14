import { useEffect, useId, useRef, useState } from 'react'
import {
  currencyForCountry,
  fetchSteamLow,
  formatMoney,
  localeForCountry,
  parseSteamAppId,
  resolveGame,
  searchGames,
} from '../../lib/steamPriceTrackerApi'
import RegionSelect from './RegionSelect'

export default function GameSearchInput({ cc, onCountryChange, onSelect, selected, onClear }) {
  const currency = currencyForCountry(cc)
  const moneyLocale = localeForCountry(cc)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [active, setActive] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const listId = useId()
  const timer = useRef(null)
  const wrapRef = useRef(null)
  const inputRef = useRef(null)
  const [low, setLow] = useState(null)

  useEffect(() => {
    if (selected) setQ(selected.name || '')
  }, [selected])

  useEffect(() => {
    if (!selected?.appid) {
      setLow(null)
      return undefined
    }
    let cancelled = false
    setLow(null)
    void fetchSteamLow(selected.appid, cc)
      .then((data) => {
        if (!cancelled) setLow(data.low || null)
      })
      .catch(() => {
        if (!cancelled) setLow(null)
      })
    return () => {
      cancelled = true
    }
  }, [selected?.appid, cc])

  useEffect(() => {
    function onDoc(e) {
      if (!wrapRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  useEffect(() => {
    const term = q.trim()
    if (selected && term === selected.name) {
      setItems([])
      setOpen(false)
      return undefined
    }
    if (term.length < 2) {
      setItems([])
      setError('')
      setOpen(false)
      return undefined
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      setLoading(true)
      setError('')
      setOpen(true)
      try {
        const appid = parseSteamAppId(term)
        const data = appid ? await resolveGame(term, cc) : await searchGames(term, cc)
        const next = data.items || []
        setItems(next)
        setActive(0)
        if (!next.length) setError('No games found')
      } catch (err) {
        setItems([])
        setError(err.message || 'Search failed')
      } finally {
        setLoading(false)
      }
    }, 180)
    return () => clearTimeout(timer.current)
  }, [q, cc, selected])

  function pick(item) {
    onSelect(item)
    setQ(item.name)
    setOpen(false)
    setItems([])
  }

  function clear() {
    setQ('')
    setItems([])
    setOpen(false)
    onClear?.()
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const showList = open && (loading || items.length > 0 || error)

  if (selected) {
    return (
      <div className="CC__spt-picked">
        {selected.header_image ? <img src={selected.header_image} alt="" /> : null}
        <div className="CC__spt-picked-main">
          <div className="CC__spt-picked-copy">
            <strong>{selected.name}</strong>
            <span>
              {selected.is_free ? 'Free' : formatMoney(selected.final_cents, currency, moneyLocale)}
              {selected.discount_percent ? ` · ${selected.discount_percent}% off` : ''}
            </span>
            {low ? (
              <span className="CC__spt-steam-low">
                Lowest on Steam in 2 years:{' '}
                {formatMoney(low.cents, low.currency || selected.currency)}
              </span>
            ) : null}
          </div>
          <RegionSelect value={cc} onChange={onCountryChange} />
        </div>
        <button type="button" className="CC__spt-picked-clear" onClick={clear}>
          Change
        </button>
      </div>
    )
  }

  return (
    <div className="CC__spt-search" ref={wrapRef}>
      <label className="CC__spt-sr" htmlFor="spt-game">
        Game
      </label>
      <input
        ref={inputRef}
        id="spt-game"
        className="CC__input CC__spt-search-input"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          if (selected) onSelect(null)
        }}
        onFocus={() => {
          if (items.length || error || loading) setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setOpen(false)
            return
          }
          if (!open || !items.length) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((i) => Math.min(i + 1, items.length - 1))
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => Math.max(i - 1, 0))
          }
          if (e.key === 'Enter' && items[active]) {
            e.preventDefault()
            pick(items[active])
          }
        }}
        placeholder="Paste Steam URL, steamdb or search for the game's name"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        autoFocus
      />
      {showList ? (
        <ul id={listId} className="CC__spt-dropdown" role="listbox">
          {loading ? <li className="CC__spt-dropdown-status">Searching…</li> : null}
          {!loading && error ? <li className="CC__spt-dropdown-status">{error}</li> : null}
          {items.map((item, i) => (
            <li key={item.appid} role="option" aria-selected={i === active}>
              <button
                type="button"
                className={`CC__spt-dropdown-item${i === active ? ' is-active' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(item)}
              >
                {item.header_image ? (
                  <img src={item.header_image} alt="" width={72} height={34} />
                ) : null}
                <span>
                  <strong>{item.name}</strong>
                  <small>
                    {item.is_free ? 'Free' : formatMoney(item.final_cents, currency, moneyLocale)}
                    {item.discount_percent ? ` · ${item.discount_percent}% off` : ''}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
