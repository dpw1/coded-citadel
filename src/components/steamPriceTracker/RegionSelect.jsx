import { useEffect, useId, useRef, useState } from 'react'
import { COUNTRY_OPTIONS, flagUrl } from '../../lib/steamPriceTrackerApi'

export default function RegionSelect({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const listId = useId()
  const current = COUNTRY_OPTIONS.find((o) => o.cc === value) || COUNTRY_OPTIONS[0]

  useEffect(() => {
    function onDoc(e) {
      if (!wrapRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  return (
    <div className="CC__spt-field CC__spt-region" ref={wrapRef}>
      <button
        type="button"
        className="CC__input CC__spt-region-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Store region: ${current.label}`}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
      >
        <img src={flagUrl(current.cc)} alt="" width={20} height={14} />
        <span>{current.currency}</span>
      </button>
      {open ? (
        <ul id={listId} className="CC__spt-dropdown CC__spt-region-menu" role="listbox">
          {COUNTRY_OPTIONS.map((opt) => (
            <li key={opt.cc} role="option" aria-selected={opt.cc === value}>
              <button
                type="button"
                className={`CC__spt-dropdown-item${opt.cc === value ? ' is-active' : ''}`}
                onClick={() => {
                  onChange(opt.cc)
                  setOpen(false)
                }}
              >
                <img src={flagUrl(opt.cc)} alt="" width={20} height={14} />
                <span>
                  {opt.label} · {opt.currency}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
