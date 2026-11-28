'use client'

import { useEffect, useRef, type ReactNode } from 'react'

export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element?.animate || typeof IntersectionObserver === 'undefined') return

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (preference.matches) return

    let animation: Animation | undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return

      observer.disconnect()
      if (preference.matches) return

      animation = element.animate(
        [
          { opacity: 0.88, transform: 'translateY(9px)' },
          { opacity: 1, transform: 'translateY(0px)' },
        ],
        { duration: 420, easing: 'ease-out' },
      )
    }, { threshold: 0.25 })

    const handlePreferenceChange = (event: MediaQueryListEvent) => {
      if (event.matches) animation?.cancel()
    }

    observer.observe(element)
    preference.addEventListener('change', handlePreferenceChange)

    return () => {
      observer.disconnect()
      preference.removeEventListener('change', handlePreferenceChange)
      animation?.cancel()
    }
  }, [])

  return (
    <div className={className} ref={ref}>
      {children}
    </div>
  )
}
