import 'server-only'
import { boundedSetting, getChatCredentials, getChatTimeout } from '@/lib/chat/config'
import { createGemini } from '@/lib/chat/gemini'
import { CHAT_UNAVAILABLE, handleChat } from '@/lib/chat/handler'
import { createQuota } from '@/lib/chat/quota'
import { ChatError } from '@/lib/chat/request'

export const runtime = 'nodejs'
export const maxDuration = 60

export function POST(request: Request) {
  const timeout = getChatTimeout()
  return handleChat(request, timeout, () => {
    const credentials = getChatCredentials()
    if (!credentials) throw new ChatError(503, CHAT_UNAVAILABLE)
    const { apiKey, model, url, token } = credentials
    return {
      inputBudget: boundedSetting('CHAT_INPUT_TOKENS', 16_000, 10_000, 16_000),
      reserve: createQuota(url, token, timeout).reserve,
      generate: createGemini(apiKey, model),
    }
  })
}
