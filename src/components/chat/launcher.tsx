'use client'

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Minus, Sparkles } from 'lucide-react'
import styles from './launcher.module.css'

const ChatPanel = lazy(() => import('./panel'))

export function ChatLauncher() {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [footerVisible, setFooterVisible] = useState(false)
  const launcher = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const dismiss = useCallback((restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) launcher.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const footer = document.querySelector('.site-footer')
    if (!footer) return
    const observer = new IntersectionObserver(([entry]) => setFooterVisible(entry.isIntersecting))
    observer.observe(footer)
    return () => observer.disconnect()
  }, [])

  return <div className={styles.dock}>
    <button
      ref={launcher}
      className={styles.launcher}
      data-footer-visible={footerVisible}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={loaded ? 'portfolio-chat' : undefined}
      type="button"
      onClick={() => {
        if (open) {
          if (dialog.current?.open) dialog.current.requestClose()
          else dismiss()
        } else {
          setLoaded(true)
          setOpen(true)
        }
      }}
    >
      <span className={styles.face}>
        <span className={styles.launcherIcon} aria-hidden="true">
          <Sparkles size={18} className={styles.sparkles} />
          <Minus size={18} className={styles.minus} />
        </span>
        Ask AI
      </span>
    </button>
    {loaded && <Suspense fallback={open ? <span className={styles.loading} role="status">Opening assistant…</span> : null}>
      <ChatPanel open={open} onDismiss={dismiss} dialog={dialog} />
    </Suspense>}
  </div>
}
