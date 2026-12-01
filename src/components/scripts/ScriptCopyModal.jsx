import { useEffect } from 'react'
import { createPortal } from 'react-dom'

function stepParts(step) {
  if (Array.isArray(step.parts) && step.parts.length) return step.parts
  const source = String(step.text || '')
  const parts = []
  const re = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g
  let last = 0
  let match
  while ((match = re.exec(source))) {
    if (match.index > last) parts.push({ text: source.slice(last, match.index) })
    parts.push({ text: match[1], href: match[2] })
    last = match.index + match[0].length
  }
  if (last < source.length) parts.push({ text: source.slice(last) })
  return parts.length ? parts : [{ text: source }]
}

export default function ScriptCopyModal({ open, steps = [], onClose }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="CC__scripts-modal-overlay"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="CC__scripts-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cc-script-copy-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="CC__scripts-modal__close" onClick={onClose} aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <h3 id="cc-script-copy-title" className="CC__scripts-modal__title">
          Code copied!
        </h3>
        <p className="CC__scripts-modal__lede">Here is how to use it:</p>
        {steps.length > 0 ? (
          <ol className="CC__scripts-modal__steps">
            {steps.map((step) => (
              <li key={step.n} className="CC__scripts-modal__step">
                <span className="CC__scripts-steps__n">{step.n}</span>
                <div>
                  <p className="CC__scripts-modal__step-text">
                    {stepParts(step).map((part, index) =>
                      part.href ? (
                        <a
                          key={`${step.n}-${index}`}
                          href={part.href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {part.text}
                        </a>
                      ) : (
                        <span key={`${step.n}-${index}`}>{part.text}</span>
                      ),
                    )}
                  </p>
                  {step.image ? (
                    <img
                      className="CC__scripts-modal__step-image"
                      src={
                        step.image.startsWith('http')
                          ? step.image
                          : `${import.meta.env.BASE_URL}${String(step.image).replace(/^\//, '')}`
                      }
                      alt=""
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="CC__scripts-modal__lede">Paste it in the site&apos;s console (F12) and press Enter.</p>
        )}
        <button type="button" className="CC__btn CC__btn--primary" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>,
    document.body,
  )
}
