import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

export default function SptAccountMenu({ email, account, onManageBilling, onLogout, onAddEmail }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const menuId = useId().replace(/:/g, '')
  const plan = account?.isSubscribed ? account.plan : 'basic'
  const planLabel = plan === 'pro' ? 'Pro' : plan === 'plus' ? 'Plus' : 'Free'
  const loggedIn = Boolean(String(email || '').trim())
  const label = email || 'Account'
  const initial = String(email || 'A')
    .trim()
    .charAt(0)
    .toUpperCase()

  useEffect(() => {
    if (!open) return undefined
    function onDoc(e) {
      if (!wrapRef.current?.contains(e.target)) setOpen(false)
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={`CC__spt-account${open ? ' is-open' : ''}`} ref={wrapRef}>
      <button
        type="button"
        className="CC__spt-account__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="CC__spt-account__avatar" aria-hidden="true">
          {initial}
        </span>
        <span className="CC__spt-account__copy">
          <span className="CC__spt-account__name">Profile ({planLabel})</span>
          <span className="CC__spt-account__meta">{loggedIn ? email : 'No email saved'}</span>
        </span>
        <svg className="CC__spt-account__chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      </button>
      <div className="CC__spt-account__menu" id={menuId} role="menu" hidden={!open}>
        <p className="CC__spt-account__hint">{loggedIn ? label : 'Not signed in'}</p>
        {!loggedIn && onAddEmail ? (
          <button
            type="button"
            className="CC__spt-account__item"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onAddEmail()
            }}
          >
            Add email
          </button>
        ) : null}
        <Link
          className="CC__spt-account__item"
          role="menuitem"
          to="/tools/steam-price-tracker/alerts"
          onClick={() => setOpen(false)}
        >
          My alerts
        </Link>
        <Link
          className="CC__spt-account__item"
          role="menuitem"
          to="/tools/steam-price-tracker/license"
          onClick={() => setOpen(false)}
        >
          My license
        </Link>
        {account?.canManageBilling && onManageBilling ? (
          <button
            type="button"
            className="CC__spt-account__item"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              void onManageBilling()
            }}
          >
            Billing
          </button>
        ) : null}
        {loggedIn && onLogout ? (
          <button
            type="button"
            className="CC__spt-account__item"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onLogout()
            }}
          >
            Logout
          </button>
        ) : null}
      </div>
    </div>
  )
}