import { GoogleGenAI, ThinkingLevel } from '@google/genai'
import { boundedSetting } from './config'
import type { ChatServices } from './handler'
import { ChatError } from './request'

export function geminiError(error: unknown) {
  const status = error && typeof error === 'object' && 'status' in error ? Number(error.status) : 0
  if (status === 429) {
    const retry = error instanceof Error ? /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(error.message) : null
    const delay = retry ? Math.ceil(Number(retry[1])) : 0
    const retryAfter = Number.isSafeInteger(delay) && delay > 0 && delay <= 86_400 ? delay : 60
    return new ChatError(429, 'Google Gemini has reached a usage limit.',
      retryAfter, 'provider_quota', Date.now() + retryAfter * 1000)
  }
  if ([400, 401, 403, 404].includes(status)) {
    return new ChatError(503, 'The assistant is temporarily unavailable. Please try again later.')
  }
  if (status === 408 || status === 504) return new ChatError(504, 'The assistant took too long to respond. Please try again.')
  return new ChatError(502, 'The assistant couldn’t finish its reply. Please try again.')
}

export function createGemini(apiKey: string, model: string): ChatServices['generate'] {
  const client = new GoogleGenAI({ apiKey, vertexai: false, httpOptions: { retryOptions: { attempts: 1 } } })
  const maxOutputTokens = boundedSetting('CHAT_OUTPUT_TOKENS', 1_024, 256, 2_048)
  const thinkingConfig = model.replace(/^models\//, '') === 'gemini-3.5-flash-lite'
    ? { includeThoughts: false, thinkingLevel: ThinkingLevel.MINIMAL } : undefined
  return async function* generate({ systemInstruction, messages }, signal) {
    try {
      const stream = await client.models.generateContentStream({
        model,
        contents: messages.map(({ role, content }) => ({
          role: role === 'assistant' ? 'model' : 'user',
          parts: [{ text: content }],
        })),
        config: {
          systemInstruction, abortSignal: signal, maxOutputTokens,
          thinkingConfig,
        },
      })
      let reason: string | undefined
      for await (const chunk of stream) {
        signal.throwIfAborted()
        if (chunk.promptFeedback?.blockReason) throw new ChatError(422, 'The assistant couldn’t answer that message. Try rephrasing it.')
        const candidate = chunk.candidates?.[0]
        if (candidate?.finishReason) reason = candidate.finishReason
        for (const part of candidate?.content?.parts ?? []) {
          if (!part.thought && typeof part.text === 'string' && part.text) yield part.text
        }
      }
      if (reason === 'MAX_TOKENS') return true
      if (reason === 'STOP') return false
      if (!reason) throw new ChatError(502, 'The assistant’s reply was interrupted. Please try again.')
      throw new ChatError(422, 'The assistant couldn’t complete that reply. Try rephrasing your question.')
    } catch (error) {
      if (signal.aborted || error instanceof ChatError) throw error
      throw geminiError(error)
    }
  }
}
