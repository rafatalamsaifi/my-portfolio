import { isChatQuota, MAX_REPLY_CHARS, type ChatEvent, type ChatIssue, type ChatQuota, type ChatRequest } from '@/lib/chat/protocol'

export class ReplyError extends Error {
  constructor(message: string, public issue: ChatIssue = { message }) { super(message) }
}

export async function streamReply(payload: ChatRequest, signal: AbortSignal,
  onDelta: (text: string) => void, onQuota: (quota: ChatQuota) => void) {
  const response = await fetch('/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), signal, credentials: 'same-origin',
  })
  if (!response.ok) {
    const issue = await response.json().catch(() => null)
    if (isChatQuota(issue?.quota)) onQuota(issue.quota)
    const message = typeof issue?.message === 'string' ? issue.message : 'The assistant is temporarily unavailable. Please try again.'
    throw new ReplyError(message, {
      message, status: response.status, limit: issue?.limit, retryAt: issue?.retryAt,
      retryAfter: issue?.retryAfter,
    })
  }
  if (!response.body || !response.headers.get('content-type')?.startsWith('application/x-ndjson')) {
    throw new ReplyError('The assistant returned an unreadable reply. Please try again.')
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  let length = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value
      let end = buffer.indexOf('\n')
      while (end >= 0) {
        const event: ChatEvent = JSON.parse(buffer.slice(0, end))
        buffer = buffer.slice(end + 1)
        if (event.type === 'error') throw new ReplyError(event.message, event)
        if (event.type === 'quota' && isChatQuota(event.quota)) onQuota(event.quota)
        if (event.type === 'done' && length) return !!event.truncated
        if (event.type === 'delta' && typeof event.text === 'string') {
          length += event.text.length
          if (length > MAX_REPLY_CHARS) throw new ReplyError('The reply exceeded the display limit.')
          onDelta(event.text)
        }
        end = buffer.indexOf('\n')
      }
      if (buffer.length > MAX_REPLY_CHARS * 6 + 100) break
    }
    throw new ReplyError('The reply was interrupted. Please try again.')
  } finally {
    await reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}
