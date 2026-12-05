'use client'

import { useEffect } from 'react'

/**
 * Editorial scroll-reveal runtime matching design.md:
 * - Content remains visible without JS or under prefers-reduced-motion.
 * - Includes a 4-second safety timeout so elements never remain hidden.
 */
export function RevealRoot() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion || !('IntersectionObserver' in window)) {
      document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
        el.setAttribute('data-reveal-state', 'visible')
      })
      return
    }

    const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'))
    if (elements.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement
          if (entry.isIntersecting) {
            el.setAttribute('data-reveal-state', 'visible')
          } else if (entry.boundingClientRect.top > window.innerHeight || entry.boundingClientRect.bottom < 0) {
            el.setAttribute('data-reveal-state', 'idle')
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    )

    elements.forEach((el) => {
      const rect = el.getBoundingClientRect()
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        el.setAttribute('data-reveal-state', 'visible')
      } else {
        el.setAttribute('data-reveal-state', 'idle')
      }
      observer.observe(el)
    })

    const safetyTimer = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
        if (el.getAttribute('data-reveal-state') !== 'visible') {
          el.setAttribute('data-reveal-state', 'visible')
        }
      })
    }, 4000)

    return () => {
      observer.disconnect()
      window.clearTimeout(safetyTimer)
    }
  }, [])

  return null
}
