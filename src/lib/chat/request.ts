import { chatModes, isChatMessage, MAX_BODY_BYTES, MAX_HISTORY_BYTES, MAX_HISTORY_MESSAGES, MAX_USER_CHARS, type ChatLimit, type ChatQuota, type ChatRequest } from './protocol'

export class ChatError extends Error {
  constructor(public status: number, message: string, public retryAfter?: number,
    public limit?: ChatLimit, public retryAt?: number, public quota?: ChatQuota) {
    super(message)
  }
}

function hasOnlyKeys(value: object, keys: string[]) {
  return Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key))
}

export function assertChatOrigin(request: Request, quotaRead = false) {
  let origin = request.headers.get('origin')
  const site = request.headers.get('sec-fetch-site')
  const url = new URL(request.url)
  const host = request.headers.get('host')
  // Next's internal request URL can use a bind host in local development.
  const platformOrigin = host && !/[^a-z0-9.:[\]-]/i.test(host)
    ? `${process.env.VERCEL === '1' ? 'https:' : url.protocol}//${host}` : undefined
  if (quotaRead && !origin) {
    const referrer = request.headers.get('referer')
    if (referrer) {
      try { origin = new URL(referrer).origin } catch {}
    }
  }
  const sameOrigin = origin ? origin === url.origin || origin === platformOrigin : quotaRead && site === 'same-origin'
  if (!sameOrigin || (site && site !== 'same-origin') || (quotaRead && request.headers.get('x-chat-quota') !== '1')) {
    throw new ChatError(403, 'Please send your message from the portfolio website.')
  }
}

export async function readChatRequest(request: Request, signal: AbortSignal): Promise<ChatRequest> {
  assertChatOrigin(request)
  const contentType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase()
  if (contentType !== 'application/json') throw new ChatError(415, 'Please send a JSON request.')
  const contentLength = request.headers.get('content-length')
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_BODY_BYTES)) {
    throw new ChatError(413, 'This request is too large.')
  }
  if (!request.body) throw new ChatError(400, 'Please send a message.')

  const reader = request.body.getReader()
  const onAbort = () => { void reader.cancel().catch(() => undefined) }
  signal.addEventListener('abort', onAbort, { once: true })
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let raw = ''
  let body: unknown
  try {
    signal.throwIfAborted()
    for (;;) {
      const { done, value } = await reader.read()
      signal.throwIfAborted()
      if (done) break
      size += value.byteLength
      if (size > MAX_BODY_BYTES) throw new ChatError(413, 'This request is too large.')
      raw += decoder.decode(value, { stream: true })
    }
    body = JSON.parse(raw + decoder.decode())
  } catch (error) {
    onAbort()
    if (signal.aborted || error instanceof ChatError) throw error
    throw new ChatError(400, 'This message could not be read.')
  } finally {
    signal.removeEventListener('abort', onAbort)
    reader.releaseLock()
  }

  if (!body || typeof body !== 'object' || !('mode' in body) || !('message' in body) ||
    !('history' in body) || !hasOnlyKeys(body, ['mode', 'message', 'history'])) {
    throw new ChatError(400, 'This message has an invalid format.')
  }
  const mode = chatModes.find((item) => item === body.mode)
  if (!mode) throw new ChatError(400, 'Please select a valid chat mode.')
  if (typeof body.message !== 'string' || !body.message.trim()) throw new ChatError(400, 'Please enter a message.')
  if (body.message.length > MAX_USER_CHARS) throw new ChatError(413, 'Please use 2,000 characters or fewer.')
  if (!Array.isArray(body.history) || body.history.length > MAX_HISTORY_MESSAGES || body.history.length % 2 ||
    !body.history.every((item, index) => isChatMessage(item) &&
      hasOnlyKeys(item, ['role', 'content']) && item.role === (index % 2 ? 'assistant' : 'user'))) {
    throw new ChatError(400, 'This conversation has an invalid history.')
  }
  if (Buffer.byteLength(JSON.stringify(body.history)) > MAX_HISTORY_BYTES) {
    throw new ChatError(413, 'This conversation is too large. Start a new conversation and try again.')
  }
  return { mode, message: body.message.trim(), history: body.history }
}
