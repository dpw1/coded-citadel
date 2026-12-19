import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import PromptHowToSection from './PromptHowToSection'

export default function PromptHowToModal({ open, onClose }) {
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
    <div className="CC__scripts-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="CC__scripts-modal CC__scripts-modal--howto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cc-prompt-howto-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="CC__scripts-modal__close" onClick={onClose} aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <h2 id="cc-prompt-howto-title" className="CC__scripts-modal__title">
          How to use these prompts
        </h2>
        <PromptHowToSection />
      </div>
    </div>,
    document.body,
  )
}
