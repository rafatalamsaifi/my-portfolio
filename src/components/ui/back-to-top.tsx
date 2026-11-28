'use client'

import { ArrowUp } from 'lucide-react'

export function BackToTop() {
  function scrollToTop() {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' })
  }

  return (
    <button type="button" className="back-to-top" aria-label="Back to top" onClick={scrollToTop}>
      <ArrowUp size={17} aria-hidden="true" />
    </button>
  )
}
