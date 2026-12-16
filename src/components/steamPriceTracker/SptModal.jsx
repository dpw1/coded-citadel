export function SptModalClose({ onClose, disabled, className = 'CC__spt-checkout__x' }) {
  return (
    <button type="button" className={className} aria-label="Close" onClick={onClose} disabled={disabled}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  )
}

/**
 * Shared Steam Price Tracker modal shell (backdrop, panel, close).
 * size: "checkout" | "plans"
 */
export default function SptModal({
  onClose,
  title,
  titleId,
  size = 'checkout',
  closeDisabled = false,
  scrollBody = false,
  children,
}) {
  const isPlans = size === 'plans'
  return (
    <div className="CC__spt-checkout" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" className="CC__spt-checkout__backdrop" aria-label="Close" onClick={onClose} />
      <div
        className={`CC__spt-checkout__panel CC__card${
          isPlans ? ' CC__spt-checkout__panel--plans' : ' CC__spt-checkout__panel--flow'
        }`}
      >
        {isPlans ? (
          <div className="CC__spt-checkout__head">
            <h3 id={titleId} className="CC__spt-checkout__title">
              {title}
            </h3>
            <SptModalClose onClose={onClose} disabled={closeDisabled} />
          </div>
        ) : (
          <SptModalClose onClose={onClose} disabled={closeDisabled} />
        )}
        {scrollBody ? (
          <div className="CC__spt-checkout__scroll">{children}</div>
        ) : isPlans ? (
          children
        ) : (
          <div className="CC__spt-checkout__body">{children}</div>
        )}
      </div>
    </div>
  )
}