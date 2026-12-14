const STEPS = [
  { n: 1, label: 'Load wishlist' },
  { n: 2, label: 'Select games' },
  { n: 3, label: 'Set prices' },
  { n: 4, label: 'Add email' },
]

export default function WishlistStepper({ step, maxReachable = 1, onGoTo }) {
  const fill = STEPS.length > 1 ? ((Math.min(step, STEPS.length) - 1) / (STEPS.length - 1)) * 100 : 0

  return (
    <ol className="CC__spt-steps" aria-label="Import progress">
      <span className="CC__spt-steps__track" aria-hidden="true">
        <span className="CC__spt-steps__fill" style={{ width: `${fill}%` }} />
      </span>
      {STEPS.map((item) => {
        const state = step > item.n ? 'is-done' : step === item.n ? 'is-current' : 'is-todo'
        const canGo = item.n <= maxReachable && item.n !== step
        return (
          <li key={item.n} className={`CC__spt-steps__item ${state}`}>
            <button
              type="button"
              className="CC__spt-steps__dot"
              aria-current={step === item.n ? 'step' : undefined}
              aria-label={item.label}
              disabled={!canGo}
              onClick={() => {
                if (canGo) onGoTo?.(item.n)
              }}
            >
              {step > item.n ? (
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M6.2 11.2 3.4 8.4l1.2-1.2 1.6 1.6 4.2-4.2 1.2 1.2z"
                  />
                </svg>
              ) : (
                item.n
              )}
            </button>
            <span className="CC__spt-steps__label">{item.label}</span>
          </li>
        )
      })}
    </ol>
  )
}
