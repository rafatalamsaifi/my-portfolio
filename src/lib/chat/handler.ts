import { prepareContext } from './context'
import { MAX_REPLY_CHARS, type ChatEvent, type ChatQuota } from './protocol'
import { assertChatOrigin, ChatError, readChatRequest } from './request'

export type ChatServices = {
  inputBudget: number
  reserve: (request: Request) => Promise<{ quota: ChatQuota; release: () => Promise<void> }>
  generate: (context: ReturnType<typeof prepareContext>, signal: AbortSignal) => AsyncGenerator<string, boolean, void>
}

export const CHAT_UNAVAILABLE = 'The assistant is temporarily unavailable. Please try again later.'
const headers = { 'Cache-Control': 'private, no-store, no-transform', 'X-Content-Type-Options': 'nosniff' }

function publicError(error: unknown, deadline: AbortSignal) {
  if (deadline.aborted) return new ChatError(504, 'The assistant took too long to respond. Please try again.')
  return error instanceof ChatError ? error : new ChatError(503, CHAT_UNAVAILABLE)
}

function errorDetails(error: ChatError) {
  return { message: error.message, retryAfter: error.retryAfter, retryAt: error.retryAt, limit: error.limit, status: error.status }
}

export async function handleQuotaRead(request: Request, read: () => Promise<ChatQuota>) {
  try {
    assertChatOrigin(request, true)
    return Response.json(await read(), { headers })
  } catch (error) {
    const safe = error instanceof ChatError ? error : new ChatError(503, CHAT_UNAVAILABLE)
    return Response.json({ message: safe.message }, { status: safe.status, headers })
  }
}

export async function handleChat(request: Request, timeoutMs: number, getServices: () => ChatServices) {
  const deadline = AbortSignal.timeout(timeoutMs)
  const cancel = new AbortController()
  const signal = AbortSignal.any([deadline, request.signal, cancel.signal])
  let release: (() => Promise<void>) | undefined
  let source: ReturnType<ChatServices['generate']> | undefined

  async function cleanup() {
    const unlock = release
    release = undefined
    // A lost Redis connection leaves the lease in place until its expiry.
    await unlock?.().catch(() => undefined)
  }

  function advance() {
    signal.throwIfAborted()
    return new Promise<IteratorResult<string, boolean>>((resolve, reject) => {
      const abort = () => reject(signal.reason)
      signal.addEventListener('abort', abort, { once: true })
      void source!.next().then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
    })
  }

  async function stop() {
    cancel.abort()
    if (source) void source.return(false).catch(() => undefined)
    await cleanup()
  }

  try {
    const payload = await readChatRequest(request, signal)
    const services = getServices()
    const context = prepareContext(payload, services.inputBudget)
    signal.throwIfAborted()
    const reservation = await services.reserve(request)
    release = reservation.release
    signal.throwIfAborted()
    source = services.generate(context, signal)
    const encoder = new TextEncoder()
    const frame = (event: ChatEvent) => encoder.encode(`${JSON.stringify(event)}\n`)
    let sent = 0
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(frame({ type: 'quota', quota: reservation.quota }))
      },
      async pull(controller) {
        const send = (event: ChatEvent) => controller.enqueue(frame(event))
        try {
          const next = await advance()
          if (next.done) {
            if (!sent) throw new ChatError(502, 'The assistant returned no text. Try rephrasing your question.')
            send({ type: 'done', truncated: next.value })
            await cleanup()
            controller.close()
            return
          }
          const text = next.value.slice(0, MAX_REPLY_CHARS - sent)
          sent += text.length
          send({ type: 'delta', text })
          if (sent >= MAX_REPLY_CHARS) {
            send({ type: 'done', truncated: true })
            await stop()
            controller.close()
          }
        } catch (error) {
          if (cancel.signal.aborted) return
          const safe = publicError(error, deadline)
          send({ type: 'error', ...errorDetails(safe) })
          await stop()
          controller.close()
        }
      },
      cancel: stop,
    })
    return new Response(stream, { headers: { ...headers, 'Content-Type': 'application/x-ndjson; charset=utf-8' } })
  } catch (error) {
    await stop()
    const safe = publicError(error, deadline)
    if (request.signal.aborted) return new Response(null, { status: 499, headers })
    return Response.json({ ...errorDetails(safe), quota: safe.quota }, {
      status: safe.status,
      headers: safe.retryAfter ? { ...headers, 'Retry-After': String(safe.retryAfter) } : headers,
    })
  }
}
