'use client'

import { Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import styles from './panel.module.css'

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 2500)
    return () => window.clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied')
    } catch {
      setStatus('Copy unavailable')
    }
  }

  return <span className={styles.copy}>
    <button type="button" className={styles.icon} onClick={copy} aria-label={label} title={label}><Copy size={14} aria-hidden="true" /></button>
    <span role="status">{status}</span>
  </span>
}
