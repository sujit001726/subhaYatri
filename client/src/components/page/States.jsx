// Loading, empty and error blocks used by every page that fetches data.

export function LoadingBlock({ label = 'Loading', rows = 3 }) {
  const lines = []
  for (let index = 0; index < rows; index++) {
    lines.push(<span key={index} className="skeleton" style={{ '--i': index }} />)
  }
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <span className="visually-hidden">{label}…</span>
      {lines}
    </div>
  )
}

export function EmptyBlock({ title, text, children }) {
  return (
    <div className="state">
      <p className="state__title">{title}</p>
      {text && <p className="state__text">{text}</p>}
      {children}
    </div>
  )
}

export function ErrorBlock({ message, onRetry }) {
  return (
    <div className="state state--error" role="alert">
      <p className="state__title">This Could Not Be Loaded</p>
      <p className="state__text">{message}</p>
      {onRetry && <button type="button" className="btn btn--dark btn--sm" onClick={onRetry}>Try Again</button>}
    </div>
  )
}
