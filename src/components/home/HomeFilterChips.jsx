export default function HomeFilterChips({ items = [], activeId, onChange, ariaLabel }) {
  return (
    <div className="CC__home-extensions__chips-wrap">
      <nav className="CC__home-extensions__chips" aria-label={ariaLabel}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === activeId}
            className="CC__chip CC__home-extensions__chip"
            onClick={() => onChange?.(item.id)}
          >
            {item.icon ? item.icon : null}
            <span className="CC__home-extensions__chip-label">{item.label}</span>
            {item.count != null ? (
              <span className="CC__home-extensions__chip-count">{item.count}</span>
            ) : null}
          </button>
        ))}
      </nav>
    </div>
  )
}
