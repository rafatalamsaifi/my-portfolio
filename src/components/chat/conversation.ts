import { isChatMessage, MAX_REPLY_CHARS, MAX_USER_CHARS, type ChatIssue, type ChatMode } from '@/lib/chat/protocol'

export type Turn = {
  question: string
  answer?: string
  outcome: 'pending' | 'complete' | 'truncated' | 'stopped' | 'failed'
  issue?: ChatIssue
}
export type Conversations = Record<ChatMode, Turn[]>
export const storageKey = 'portfolio-ai-chat-v1'
export const emptyConversations = (): Conversations => ({ portfolio: [], general: [] })

const MAX_TURNS = 12
const MAX_STORED_CHARS = 52_000

export function trimTurns(turns: Turn[]) {
  const result: Turn[] = []
  let size = 0
  for (const turn of turns.slice(-MAX_TURNS).reverse()) {
    size += JSON.stringify(turn).length
    if (size > MAX_STORED_CHARS) break
    result.unshift(turn)
  }
  return result
}

function restoreTurns(value: unknown): Turn[] {
  if (!Array.isArray(value)) return []
  return trimTurns(value.slice(-MAX_TURNS).flatMap((item): Turn[] => {
    if (!item || !isChatMessage({ role: 'user', content: item.question })) return []
    const question: string = item.question.slice(0, MAX_USER_CHARS)
    const answer = typeof item.answer === 'string' ? item.answer.slice(0, MAX_REPLY_CHARS) : undefined
    if (answer && (item.outcome === 'complete' || item.outcome === 'truncated')) {
      return [{ question, answer, outcome: item.outcome }]
    }
    return [{ question, answer, outcome: 'stopped' }]
  }))
}

export function restoreConversations(): Conversations {
  try {
    const raw = sessionStorage.getItem(storageKey)
    if (raw && raw.length <= MAX_STORED_CHARS * 2 + 100) {
      const stored = JSON.parse(raw)
      return { portfolio: restoreTurns(stored?.portfolio), general: restoreTurns(stored?.general) }
    }
  } catch {}
  return emptyConversations()
}

export function persistConversations(conversations: Conversations) {
  try {
    if (conversations.portfolio.length || conversations.general.length) {
      sessionStorage.setItem(storageKey, JSON.stringify(conversations))
    } else {
      sessionStorage.removeItem(storageKey)
    }
  } catch {}
}
