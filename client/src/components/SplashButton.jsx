// Accent button with a liquid fill on hover.
// Two circles grow from the exact point where the cursor enters, and shrink back
// towards the point where it leaves, so the colour spreads like a splash of water.

export default function SplashButton({ className = '', children, ...props }) {
  // Save the cursor position inside the button as CSS variables
  function moveSplashOrigin(event) {
    const box = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - box.left
    const y = event.clientY - box.top
    event.currentTarget.style.setProperty('--splash-x', x + 'px')
    event.currentTarget.style.setProperty('--splash-y', y + 'px')
  }

  return (
    <button
      className={'btn btn--accent btn--splash ' + className}
      onMouseEnter={moveSplashOrigin}
      onMouseLeave={moveSplashOrigin}
      {...props}
    >
      <span className="splash splash--back" aria-hidden="true" />
      <span className="splash splash--front" aria-hidden="true" />
      <span className="btn__label">{children}</span>
    </button>
  )
}
