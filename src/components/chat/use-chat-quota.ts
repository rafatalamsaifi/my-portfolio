import { useCallback, useEffect, useRef, useState } from 'react'
import { isChatQuota, type ChatIssue, type ChatQuota } from '@/lib/chat/protocol'

export function formatRetryWait(seconds: number) {
  const unit = (amount: number, name: string) => `${amount} ${name}${amount === 1 ? '' : 's'}`
  if (seconds < 60) return unit(Math.max(1, Math.ceil(seconds)), 'second')
  const minutes = Math.ceil(seconds / 60)
  if (minutes < 60) return unit(minutes, 'minute')
  const hours = unit(Math.floor(minutes / 60), 'hour')
  return minutes % 60 ? `${hours} and ${unit(minutes % 60, 'minute')}` : hours
}

export function useChatQuota(open: boolean) {
  const [quota, setQuota] = useState<ChatQuota>()
  const [failed, setFailed] = useState(false)
  const [hold, setHold] = useState<(ChatIssue & { retryAt: number })>()
  const [observedAt, setObservedAt] = useState(0)
  const channel = useRef<BroadcastChannel | null>(null)
  const reads = useRef(0)
  const reconciliation = useRef<number | undefined>(undefined)

  const apply = useCallback((value: ChatQuota, broadcast = false) => {
    const now = Date.now()
    if (value.resetsAt <= now) return
    reads.current += 1
    setQuota((current) => !current || value.resetsAt > current.resetsAt ||
      (value.resetsAt === current.resetsAt && value.remaining < current.remaining) ? value : current)
    setFailed(false)
    setObservedAt(now)
    if (broadcast) channel.current?.postMessage(value)
  }, [])

  const refresh = useCallback(async (signal?: AbortSignal, broadcast = false) => {
    const read = ++reads.current
    try {
      const response = await fetch('/api/chat/quota', {
        cache: 'no-store', credentials: 'same-origin', headers: { 'X-Chat-Quota': '1' }, signal,
      })
      if (!response.ok) throw new Error('Quota unavailable')
      const value: unknown = await response.json()
      if (!isChatQuota(value)) throw new Error('Invalid quota')
      if (read === reads.current && !signal?.aborted) apply(value, broadcast)
    } catch {
      if (read === reads.current && !signal?.aborted) setFailed(true)
    }
  }, [apply])

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const connection = new BroadcastChannel('portfolio-chat-quota')
    channel.current = connection
    connection.onmessage = (event) => { if (isChatQuota(event.data)) apply(event.data) }
    return () => {
      channel.current = null
      connection.close()
    }
  }, [apply])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setObservedAt(Date.now())
      void refresh(controller.signal)
    }, 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [open, refresh])

  useEffect(() => {
    const now = Date.now()
    const reset = Math.min(quota && quota.resetsAt > now ? quota.resetsAt : Infinity, hold?.retryAt ?? Infinity)
    if (!open || !Number.isFinite(reset)) return
    const timer = window.setTimeout(() => {
      const observed = Date.now()
      setObservedAt(observed)
      if (hold && hold.retryAt <= observed) setHold(undefined)
      if (quota && quota.resetsAt <= observed) {
        setQuota(undefined)
        setFailed(false)
      }
      void refresh()
    }, Math.max(0, reset - now) + 50)
    return () => window.clearTimeout(timer)
  }, [hold, open, quota, refresh])

  useEffect(() => () => window.clearTimeout(reconciliation.current), [])

  function reconcile(cancelled: boolean) {
    window.clearTimeout(reconciliation.current)
    if (cancelled) {
      // A reservation already sent to Redis can settle shortly after the browser aborts.
      reconciliation.current = window.setTimeout(() => { void refresh(undefined, true) }, 2_650)
    } else {
      void refresh(undefined, true)
    }
  }

  function applyLimit(issue: ChatIssue) {
    const retryAt = issue.retryAt
    const now = Date.now()
    if (!issue.limit || !retryAt || retryAt <= now) return
    setObservedAt(now)
    setHold((previous) => !previous || retryAt >= previous.retryAt ? { ...issue, retryAt } : previous)
  }

  const current = quota && quota.resetsAt > observedAt ? quota : undefined
  const activeHold = hold && hold.retryAt > observedAt ? hold : undefined
  const retryAt = activeHold?.retryAt ?? (current?.remaining === 0 ? current.resetsAt : undefined)
  return {
    quota: failed ? null : current,
    hold: activeHold,
    retryWait: retryAt === undefined ? undefined : formatRetryWait((retryAt - observedAt) / 1000),
    blocked: current?.remaining === 0 || !!activeHold,
    apply, applyLimit, reconcile,
  }
}
