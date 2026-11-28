'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Download, Menu, Moon, Sun, X } from 'lucide-react'
import { profile } from '@/data/profile'
import { navigation } from '@/lib/site'

const themeEvent = 'portfolio-theme-change'
const scrollKeys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab'])

function subscribe(listener: () => void) {
  window.addEventListener(themeEvent, listener)
  return () => window.removeEventListener(themeEvent, listener)
}

function sectionScrollTop(section: HTMLElement) {
  const root = document.documentElement
  const padding = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0
  const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0
  const top = section.getBoundingClientRect().top + window.scrollY - padding - margin
  return Math.max(0, Math.min(top, root.scrollHeight - root.clientHeight))
}

export function Header({ resumeHref }: { resumeHref?: string }) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeHref, setActiveHref] = useState<string>()
  const header = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const sectionScroll = useRef<{ section: HTMLElement; href: string; top: number } | undefined>(undefined)
  const themeFrame = useRef(0)
  const light = useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === 'light', () => false)

  useEffect(() => {
    return () => {
      window.cancelAnimationFrame(themeFrame.current)
      delete document.documentElement.dataset.themeSwitching
    }
  }, [])

  useEffect(() => {
    if (pathname !== '/') return

    let frame: number | undefined

    function updateActiveSection() {
      frame = undefined
      const pending = sectionScroll.current
      if (pending) {
        if (window.location.hash !== pending.href.slice(1) || Math.abs(window.scrollY - pending.top) > 1) return
        sectionScroll.current = undefined
      }

      const root = document.documentElement
      if (root.scrollHeight - root.clientHeight - window.scrollY <= 1) {
        // The last section may not reach the header when the footer is visible.
        setActiveHref(navigation.at(-1)?.href)
        return
      }

      const boundary = (header.current?.getBoundingClientRect().bottom ?? 0) + 1
      const active = navigation.findLast(({ href }) => {
        const top = document.getElementById(href.slice(2))?.getBoundingClientRect().top
        return top !== undefined && top <= boundary
      })
      setActiveHref(active?.href)
    }

    function scheduleUpdate() {
      frame ??= window.requestAnimationFrame(updateActiveSection)
    }

    function refreshDestination() {
      const pending = sectionScroll.current
      if (pending) pending.top = sectionScrollTop(pending.section)
      scheduleUpdate()
    }

    function handleScrollEnd() {
      if (sectionScroll.current) refreshDestination()
    }

    function resumeScrollSpy() {
      if (!sectionScroll.current) return
      sectionScroll.current = undefined
      scheduleUpdate()
    }

    function handlePointerDown(event: PointerEvent) {
      if (!(event.target instanceof Node && header.current?.contains(event.target))) resumeScrollSpy()
    }

    function handleScrollKey(event: KeyboardEvent) {
      if (scrollKeys.has(event.key)) resumeScrollSpy()
    }

    const listeners = new AbortController()
    const { signal } = listeners
    scheduleUpdate()
    window.addEventListener('scroll', scheduleUpdate, { passive: true, signal })
    window.addEventListener('resize', refreshDestination, { signal })
    document.addEventListener('scrollend', handleScrollEnd, { signal })
    window.addEventListener('wheel', resumeScrollSpy, { passive: true, signal })
    window.addEventListener('touchmove', resumeScrollSpy, { passive: true, signal })
    window.addEventListener('pointerdown', handlePointerDown, { capture: true, signal })
    window.addEventListener('keydown', handleScrollKey, { signal })
    window.addEventListener('popstate', resumeScrollSpy, { signal })
    // Keyboard and assistive technology can activate this button without pointer events.
    document.querySelector('.back-to-top')?.addEventListener('click', resumeScrollSpy, { signal })
    return () => {
      listeners.abort()
      sectionScroll.current = undefined
      if (frame !== undefined) window.cancelAnimationFrame(frame)
    }
  }, [pathname])

  function navigateToSection(href: string, event: { preventDefault(): void }) {
    const { pathname, search, hash } = window.location
    if (pathname !== '/') return

    const section = document.getElementById(href.slice(2))
    if (!section) return

    const top = sectionScrollTop(section)
    sectionScroll.current = Math.abs(window.scrollY - top) > 1 ? { section, href, top } : undefined
    setActiveHref(href)

    if (`${pathname}${search}${hash}` !== href) return

    event.preventDefault()
    section.scrollIntoView({ block: 'start' })
  }

  function toggleTheme() {
    const root = document.documentElement
    const theme = root.dataset.theme === 'light' ? 'dark' : 'light'
    window.cancelAnimationFrame(themeFrame.current)
    root.dataset.themeSwitching = ''
    root.dataset.theme = theme

    // Let the new palette render before restoring hover transitions.
    themeFrame.current = window.requestAnimationFrame(() => {
      themeFrame.current = window.requestAnimationFrame(() => {
        delete root.dataset.themeSwitching
      })
    })

    try {
      localStorage.setItem('portfolio-theme', theme)
    } catch {}
    window.dispatchEvent(new Event(themeEvent))
  }

  return (
    <header ref={header} className="site-header" onKeyDown={(event) => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false)
        menuButton.current?.focus()
      }
    }}>
      <div className="shell header-inner">
        <Link className="brand" href="/#home" aria-label={`${profile.name} home`} onClick={() => setMenuOpen(false)} onNavigate={(event) => navigateToSection('/#home', event)}>
          <span className="brand-mark" aria-hidden="true">{profile.initials}<span>.</span></span>
          <span className="brand-name">{profile.name}</span>
        </Link>
        <nav aria-label="Main navigation" className="desktop-navigation">
          {navigation.map(({ href, label }) => (
            <Link key={href} href={href} onNavigate={(event) => navigateToSection(href, event)} aria-current={pathname === '/' && activeHref === href ? 'location' : undefined}>{label}</Link>
          ))}
        </nav>
        <div className="header-actions">
          {resumeHref && (
            <a className="header-resume" href={resumeHref} download aria-label="Download Resume">
              <Download size={15} aria-hidden="true" /> Resume
            </a>
          )}
          <button type="button" className="icon-button" aria-label={light ? 'Switch to dark theme' : 'Switch to light theme'} onClick={toggleTheme}>
            <Sun className="theme-icon-sun" size={17} aria-hidden="true" />
            <Moon className="theme-icon-moon" size={17} aria-hidden="true" />
          </button>
          <button ref={menuButton} type="button" className="icon-button menu-button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        <nav aria-label="Mobile navigation" id="mobile-navigation" className="mobile-navigation" hidden={!menuOpen}>
          {navigation.map(({ href, label }) => (
            <Link key={href} href={href} onClick={() => setMenuOpen(false)} onNavigate={(event) => navigateToSection(href, event)} aria-current={pathname === '/' && activeHref === href ? 'location' : undefined}>{label}</Link>
          ))}
          {resumeHref && <a href={resumeHref} download><Download size={16} aria-hidden="true" /> Download Resume</a>}
        </nav>
      </div>
    </header>
  )
}
