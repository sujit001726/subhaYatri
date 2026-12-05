// Sets <meta name="robots" content="noindex"> while a private page (sign-in, payment, tracking) is open,
// and puts the previous value back when the visitor leaves.

import { useEffect } from 'react'

export function useNoIndex() {
  useEffect(() => {
    let tag = document.head.querySelector('meta[name="robots"]')
    let previous = null
    if (tag) {
      previous = tag.getAttribute('content')
    } else {
      tag = document.createElement('meta')
      tag.setAttribute('name', 'robots')
      document.head.appendChild(tag)
    }
    tag.setAttribute('content', 'noindex, nofollow')

    return () => {
      if (previous === null) {
        tag.remove()
      } else {
        tag.setAttribute('content', previous)
      }
    }
  }, [])
}
