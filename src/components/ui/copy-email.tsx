'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'

export function CopyEmail({ email }: { email: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const resetTimer = useRef<number | undefined>(undefined)
  const latestCopy = useRef(0)

  useEffect(() => {
    return () => {
      latestCopy.current += 1
      window.clearTimeout(resetTimer.current)
    }
  }, [])

  async function copyEmail() {
    const attempt = ++latestCopy.current
    window.clearTimeout(resetTimer.current)

    try {
      await navigator.clipboard.writeText(email)
    } catch {
      if (attempt === latestCopy.current) setStatus('failed')
      return
    }

    if (attempt !== latestCopy.current) return

    setStatus('copied')
    resetTimer.current = window.setTimeout(() => setStatus('idle'), 2000)
  }

  return (
    <>
      <button className="button secondary-button" type="button" onClick={copyEmail}>
        {status === 'copied' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        {status === 'copied' ? 'Copied!' : 'Copy email'}
      </button>
      <span className="copy-status" role="status">
        {status === 'copied' && 'Email copied successfully!'}
        {status === 'failed' && 'Clipboard unavailable. Select the email address to copy it.'}
      </span>
    </>
  )
}
