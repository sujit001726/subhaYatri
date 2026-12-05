// Quiet fade-and-rise for every element with the class "reveal" inside a page.
// Runs again when the dependencies change (new data), but each element animates only once.
// Reduced motion: nothing is hidden or moved.

import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

export function useReveal(scopeRef, dependencies = []) {
  useGSAP(() => {
    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const newItems = []
      for (const element of gsap.utils.toArray('.reveal', scopeRef.current)) {
        if (!element.dataset.revealBound) {
          element.dataset.revealBound = 'true'
          newItems.push(element)
        }
      }
      if (newItems.length === 0) {
        return
      }

      gsap.set(newItems, { opacity: 0, y: 28 })
      ScrollTrigger.batch(newItems, {
        start: 'top 90%',
        once: true,
        onEnter: (batch) => {
          gsap.to(batch, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out', stagger: 0.07, overwrite: true })
        },
      })
    })

    // New content changes the page height, so scroll positions must be measured again
    ScrollTrigger.refresh()
  }, { scope: scopeRef, dependencies })
}
