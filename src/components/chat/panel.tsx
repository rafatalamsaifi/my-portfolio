'use client'

import { ArrowDown, ArrowUp, Bot, Minus, Plus, Square, Trash2 } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { MAX_USER_CHARS, recentHistory, type ChatMode } from '@/lib/chat/protocol'
import { persistConversations, restoreConversations, trimTurns, type Turn } from './conversation'
import { CopyButton } from './copy-button'
import { ReplyError, streamReply } from './stream'
import { useChatQuota } from './use-chat-quota'
import styles from './panel.module.css'

const Markdown = lazy(() => import('./markdown'))
const compactViewport = '(max-width: 640px), (max-height: 480px)'

function atConversationEnd(list: HTMLDivElement) {
  return list.scrollHeight - list.clientHeight - list.scrollTop <= 2
}

const modes: { id: ChatMode; label: string }[] = [
  { id: 'portfolio', label: 'Ask About Me' },
  { id: 'general', label: 'Ask Anything' },
]
const emptyStates: Record<ChatMode, {
  heading: string
  description: string
  suggestions: { label: string; prompt: string; prefill?: true }[]
}> = {
  portfolio: {
    heading: 'Get to know Rafat',
    description: 'Ask me about his skills, experience, or projects.',
    suggestions: [
      { label: 'Technical skills', prompt: "What is Rafat's technical expertise?" },
      { label: 'Work experience', prompt: "Tell me about Rafat's professional experience." },
      { label: 'Explore projects', prompt: 'What projects has Rafat worked on?' },
      { label: 'Match my job description', prompt: 'How does Rafat’s experience match this job description?\n\n', prefill: true },
    ],
  },
  general: {
    heading: 'How can I help you?',
    description: 'Ask me anything, from coding to general knowledge.',
    suggestions: [
      { label: 'Explain a concept', prompt: 'Explain this concept in simple terms: ', prefill: true },
      { label: 'Help me with coding', prompt: 'Help me with this coding question: ', prefill: true },
      { label: 'General knowledge', prompt: 'Tell me about this topic: ', prefill: true },
      { label: 'Solve a problem', prompt: 'Walk me through how to solve this problem: ', prefill: true },
    ],
  },
}

export default function ChatPanel({ open, onDismiss, dialog }: {
  open: boolean
  onDismiss: (restoreFocus?: boolean) => void
  dialog: RefObject<HTMLDialogElement | null>
}) {
  const [mode, setMode] = useState<ChatMode>('portfolio')
  const [conversations, setConversations] = useState(restoreConversations)
  const [drafts, setDrafts] = useState({ portfolio: '', general: '' })
  const [pending, setPending] = useState<ChatMode>()
  const [liveText, setLiveText] = useState('')
  const [showBottom, setShowBottom] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [pasteLimitReached, setPasteLimitReached] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const clearButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const active = useRef<{ mode: ChatMode; controller: AbortController } | null>(null)
  // null follows the latest reply. A number preserves a manually chosen offset.
  const positions = useRef<Record<ChatMode, number | null>>({ portfolio: null, general: null })
  const turns = conversations[mode]
  const hasTurns = turns.length > 0
  const emptyState = emptyStates[mode]
  const draft = drafts[mode]
  const hasContent = hasTurns || !!draft
  const { quota, hold, retryWait, blocked, apply, applyLimit, reconcile } = useChatQuota(open)

  useEffect(() => { persistConversations(conversations) }, [conversations])
  useEffect(() => () => active.current?.controller.abort(), [])

  const dismiss = useCallback((restoreFocus = true) => {
    setConfirmClear(false)
    setPasteLimitReached(false)
    dialog.current?.close()
    onDismiss(restoreFocus)
  }, [dialog, onDismiss])

  useLayoutEffect(() => {
    if (confirmClear) cancelButton.current?.focus({ preventScroll: true })
  }, [confirmClear])

  useLayoutEffect(() => {
    const panel = dialog.current
    if (!open || !panel) return
    const compact = window.matchMedia(compactViewport)
    const viewport = window.visualViewport
    const root = document.documentElement
    const header = document.querySelector('.site-header')
    let headerObserver: ResizeObserver | undefined
    const resize = () => {
      if (!viewport) return
      panel.style.setProperty('--chat-viewport-height', `${viewport.height}px`)
      panel.style.setProperty('--chat-viewport-top', `${viewport.offsetTop}px`)
    }
    const stopTrackingLayout = () => {
      headerObserver?.disconnect()
      headerObserver = undefined
      viewport?.removeEventListener('resize', resize)
      viewport?.removeEventListener('scroll', resize)
      panel.style.removeProperty('--chat-header-height')
      panel.style.removeProperty('--chat-viewport-height')
      panel.style.removeProperty('--chat-viewport-top')
      root.style.removeProperty('--chat-modal-scrollbar')
    }
    const show = () => {
      if (panel.open && panel.matches(':modal') === compact.matches) return
      const focused = document.activeElement
      const target = focused instanceof HTMLElement && panel.contains(focused) ? focused : title.current
      panel.close()
      stopTrackingLayout()
      if (compact.matches) {
        const scrollbar = window.innerWidth - root.clientWidth
        if (scrollbar > 0) root.style.setProperty('--chat-modal-scrollbar', `${scrollbar}px`)
        panel.showModal()
        resize()
        viewport?.addEventListener('resize', resize)
        viewport?.addEventListener('scroll', resize)
      } else {
        if (header) {
          const measureHeader = () => {
            panel.style.setProperty('--chat-header-height', `${header.getBoundingClientRect().height}px`)
          }
          measureHeader()
          headerObserver = new ResizeObserver(measureHeader)
          headerObserver.observe(header, { box: 'border-box' })
        }
        panel.show()
      }
      target?.focus({ preventScroll: true })
    }
    show()
    compact.addEventListener('change', show)
    return () => {
      if (panel.open) panel.close()
      compact.removeEventListener('change', show)
      stopTrackingLayout()
    }
  }, [dialog, open])

  useEffect(() => {
    if (!open) return
    function handleEscape(event: KeyboardEvent) {
      const panel = dialog.current
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing ||
        !panel?.open || panel.matches(':modal')) return
      event.preventDefault()
      dismiss(panel.contains(document.activeElement))
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [dialog, dismiss, open])

  useLayoutEffect(() => {
    const list = scroller.current
    if (!open || !list) return
    const messages = list.firstElementChild
    if (!messages) return
    list.scrollTop = hasTurns ? positions.current[mode] ?? list.scrollHeight : 0
    if (!hasTurns) return

    const updateConversationSize = () => {
      if (positions.current[mode] === null && !atConversationEnd(list)) list.scrollTop = list.scrollHeight
      setShowBottom(!atConversationEnd(list))
    }
    updateConversationSize()
    const observer = new ResizeObserver(updateConversationSize)
    observer.observe(list)
    observer.observe(messages)
    return () => observer.disconnect()
  }, [hasTurns, mode, open])

  function reset() {
    if (active.current?.mode === mode) {
      const request = active.current
      active.current = null
      request?.controller.abort()
      setPending(undefined)
      setLiveText('')
    }
    setConversations((previous) => ({ ...previous, [mode]: [] }))
    setDrafts((previous) => ({ ...previous, [mode]: '' }))
    positions.current[mode] = null
    title.current?.focus({ preventScroll: true })
    scroller.current?.scrollTo({ top: 0, behavior: 'instant' })
    setConfirmClear(false)
    setPasteLimitReached(false)
  }

  function cancelConfirmation() {
    setConfirmClear(false)
    clearButton.current?.focus({ preventScroll: true })
  }

  async function send(question: string, action: 'draft' | 'suggestion' | 'retry' = 'draft') {
    const text = question.trim()
    if (!text || text.length > MAX_USER_CHARS || active.current || blocked) return
    const controller = new AbortController()
    const request = { mode, controller }
    active.current = request
    const previous = action === 'retry' ? turns.slice(0, -1) : turns
    const history = recentHistory(previous.flatMap((turn) => turn.answer &&
      (turn.outcome === 'complete' || turn.outcome === 'truncated') ? [
        { role: 'user', content: turn.question }, { role: 'assistant', content: turn.answer },
      ] : []))
    const updateTurn = (turn: Turn) => setConversations((current) => ({
      ...current, [mode]: trimTurns([...previous, turn]),
    }))
    setPending(mode)
    setPasteLimitReached(false)
    setLiveText('')
    positions.current[mode] = null
    updateTurn({ question: text, outcome: 'pending' })

    let answer = ''
    let quotaReceived = false
    try {
      const truncated = await streamReply({ mode, history, message: text }, controller.signal, (delta) => {
        if (!answer && action === 'draft' && active.current === request) {
          setDrafts((current) => current[mode] === draft ? { ...current, [mode]: '' } : current)
        }
        answer += delta
        if (active.current === request) setLiveText(answer)
      }, (snapshot) => {
        quotaReceived = true
        apply(snapshot, true)
      })
      if (active.current === request) updateTurn({ question: text, answer, outcome: truncated ? 'truncated' : 'complete' })
    } catch (error) {
      if (error instanceof ReplyError) applyLimit(error.issue)
      if (active.current !== request) return
      updateTurn(controller.signal.aborted ? { question: text, answer, outcome: 'stopped' } : {
        question: text, answer, outcome: 'failed', issue: error instanceof ReplyError
          ? error.issue
          : { message: 'The connection was interrupted. Please try again.' },
      })
    } finally {
      if (!quotaReceived) reconcile(controller.signal.aborted)
      if (active.current === request) {
        active.current = null
        setPending(undefined)
        setLiveText('')
      }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void send(draft)
  }

  function updateScroll() {
    const list = scroller.current
    if (!list || !open || !hasTurns) return
    const atEnd = atConversationEnd(list)
    positions.current[mode] = atEnd ? null : list.scrollTop
    setShowBottom(!atEnd)
  }

  return <dialog id="portfolio-chat" ref={dialog} className={styles.panel} aria-labelledby="portfolio-chat-title"
    aria-describedby="portfolio-chat-privacy" onCancel={(event) => { event.preventDefault(); dismiss() }}>
    <p id="portfolio-chat-privacy" className="sr-only">Google Gemini processes your chat messages.</p>
    <header className={styles.header}>
      <span className={styles.bot}><Bot size={22} aria-hidden="true" /></span>
      <div className={styles.heading}>
        <h2 id="portfolio-chat-title" ref={title} tabIndex={-1}>AI Portfolio Assistant</h2>
        <p>Powered by Google Gemini</p>
      </div>
      <button type="button" className={styles.icon} aria-label="New chat" title="New chat" onClick={reset}>
        <Plus size={19} aria-hidden="true" />
      </button>
      <button type="button" className={styles.icon} aria-label="Minimize chat" title="Minimize chat" onClick={() => dismiss()}>
        <Minus size={18} aria-hidden="true" />
      </button>
    </header>
    <div className={styles.modes} role="group" aria-label="Chat mode">
      {modes.map(({ id, label }) => <button type="button" aria-pressed={mode === id} key={id} onClick={() => {
        setConfirmClear(false)
        setPasteLimitReached(false)
        setMode(id)
      }}>{label}</button>)}
    </div>
    <div className={styles.timeline}>
      <div className={styles.scroller} ref={scroller} onScroll={updateScroll} tabIndex={0} role="region" aria-label="Conversation">
        <div className={hasTurns ? styles.messages : styles.emptyMessages}>
          {!hasTurns && <div className={styles.emptyState}>
            <Bot size={20} aria-hidden="true" />
            <h3>{emptyState.heading}</h3>
            <p>{emptyState.description}</p>
            <ul className={styles.suggestions} aria-label="Suggested questions">
              {emptyState.suggestions.map(({ label, prompt, prefill }) => <li key={label}>
                <button type="button" disabled={!!pending || blocked} onClick={() => {
                  if (prefill) {
                    setDrafts((current) => ({ ...current, [mode]: prompt }))
                    setPasteLimitReached(false)
                    input.current?.focus({ preventScroll: true })
                  } else {
                    title.current?.focus({ preventScroll: true })
                    void send(prompt, 'suggestion')
                  }
                }}>
                  {label}
                </button>
              </li>)}
            </ul>
          </div>}
          {turns.map((turn, index) => {
            const streaming = turn.outcome === 'pending'
            const answer = streaming ? liveText : turn.answer
            const status = turn.issue?.status
            const retryable = !blocked && index === turns.length - 1 && (turn.outcome === 'stopped' ||
              (turn.outcome === 'failed' && (!status || status === 429 || status >= 500)))
            return <div className={styles.turn} key={index}>
              <p className={styles.question} aria-label="You">{turn.question}</p>
              {answer && <div className={styles.response} aria-label="Assistant reply">
                {streaming ? <div className={styles.plain}>{answer}</div> : <>
                  <Suspense fallback={<div className={styles.plain}>{answer}</div>}><Markdown text={answer} /></Suspense>
                  <CopyButton text={answer} label="Copy reply" />
                </>}
              </div>}
              {streaming && <p className={styles.thinking} role="status">{answer ? 'Writing reply…' : 'Thinking…'}</p>}
              {turn.outcome === 'truncated' && <p className={styles.turnNote}>The reply reached its length limit. Ask a follow-up to continue.</p>}
              {turn.outcome === 'stopped' && <p className={styles.turnNote}>Reply stopped.</p>}
              {turn.issue && !turn.issue.limit && <p className={styles.error} role="alert">{turn.issue.message}</p>}
              {turn.issue?.limit && !hold && <p className={styles.turnNote}>{turn.issue.message}</p>}
              {retryable && <button type="button" className={styles.textButton} onClick={() => {
                input.current?.focus({ preventScroll: true })
                void send(turn.question, 'retry')
              }} disabled={!!pending}>Retry reply</button>}
            </div>
          })}
        </div>
      </div>
      {hasTurns && showBottom && <button type="button" className={styles.bottom} onClick={() => {
        const list = scroller.current
        if (list) {
          list.focus({ preventScroll: true })
          list.scrollTop = list.scrollHeight
        }
        updateScroll()
      }} aria-label="Scroll to latest message" title="Scroll to latest message"><ArrowDown size={17} aria-hidden="true" /></button>}
    </div>
    <div className={styles.composer}>
      {pending && pending !== mode && <p className={styles.turnNote} role="status">A reply is in progress in the other mode.</p>}
      {pasteLimitReached && <p id="portfolio-chat-paste-limit" className={styles.error} role="alert">
        Messages can contain up to 2,000 characters. Shorten the text before pasting it.
      </p>}
      <p className={styles.quota} role="status" aria-label="Daily message allowance"
        data-level={quota?.remaining === 0 ? 'empty' : quota && quota.remaining <= 5 ? 'low' : undefined}>
        {quota ? `${quota.remaining}/${quota.limit} messages remaining today`
          : quota === null ? 'Daily allowance unavailable' : 'Checking daily allowance…'}
      </p>
      <form onSubmit={submit}>
        <div className={styles.inputSize} data-value={draft}>
          <textarea ref={input} aria-label="Message" placeholder={mode === 'portfolio' ? 'Ask about Rafat…' : 'Ask a question…'}
            aria-describedby={pasteLimitReached ? 'portfolio-chat-paste-limit' : undefined}
            rows={1} maxLength={MAX_USER_CHARS} value={draft} onChange={(event) => {
              const value = event.currentTarget.value
              setPasteLimitReached(false)
              setDrafts((current) => ({ ...current, [mode]: value }))
            }} onPaste={(event) => {
              const { value, selectionStart, selectionEnd } = event.currentTarget
              const pasted = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')
              if (value.length - (selectionEnd - selectionStart) + pasted.length > MAX_USER_CHARS) {
                event.preventDefault()
                setPasteLimitReached(true)
              }
            }} onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                void send(draft)
              }
            }} />
        </div>
        {pending === mode ? <button key="stop" type="button" className={styles.send} aria-label="Stop reply" title="Stop reply" onClick={(event) => {
          event.preventDefault()
          input.current?.focus({ preventScroll: true })
          active.current?.controller.abort()
        }}><Square size={17} aria-hidden="true" /></button> :
          <button key="send" type="submit" className={styles.send} aria-label="Send message" title="Send message" disabled={!draft.trim() || !!pending || blocked}>
            <ArrowUp size={19} aria-hidden="true" />
          </button>}
      </form>
      {hold ? <p className={styles.error} role="alert">
        {hold.message} Try again in {retryWait}.
      </p> : quota?.remaining === 0 && <p className={styles.turnNote}>
        Daily chat limit reached. Try again in {retryWait}.
      </p>}
      <div className={styles.privacy}>
        <p>AI can make mistakes. Avoid sharing sensitive information.</p>
        <button type="button" ref={clearButton} className={styles.icon} aria-label="Clear conversation" title="Clear conversation"
          disabled={!hasContent} aria-expanded={confirmClear} onClick={() => setConfirmClear(true)}>
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
      {confirmClear && <div className={styles.confirm} role="group" aria-labelledby="portfolio-chat-confirmation">
        <p id="portfolio-chat-confirmation">Clear messages and draft in this mode?</p>
        <button className={styles.textButton} type="button" ref={cancelButton}
          aria-describedby="portfolio-chat-confirmation" onClick={cancelConfirmation}>Cancel</button>
        <button className={styles.textButton} type="button" onClick={reset}>Clear this chat</button>
      </div>}
    </div>
  </dialog>
}
