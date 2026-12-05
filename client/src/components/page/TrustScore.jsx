// Trust Score (0–100) shown as a number with a thin bar underneath.

export default function TrustScore({ score, label = 'Trust Score', dark = false }) {
  let value = Math.round(Number(score))
  if (Number.isNaN(value)) {
    value = 0
  }
  if (value > 100) {
    value = 100
  }

  let className = 'trust'
  if (dark) {
    className = 'trust trust--dark'
  }

  return (
    <div className={className}>
      <span className="trust__label">{label}</span>
      <span className="trust__value">{value}<small>/100</small></span>
      <span className="trust__bar" aria-hidden="true"><i style={{ transform: 'scaleX(' + value / 100 + ')' }} /></span>
    </div>
  )
}
