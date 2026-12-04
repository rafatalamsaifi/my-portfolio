import 'server-only'
import { getChatCredentials, getChatTimeout } from '@/lib/chat/config'
import { CHAT_UNAVAILABLE, handleQuotaRead } from '@/lib/chat/handler'
import { createQuota } from '@/lib/chat/quota'
import { ChatError } from '@/lib/chat/request'

export const runtime = 'nodejs'

export function GET(request: Request) {
  return handleQuotaRead(request, () => {
    const credentials = getChatCredentials()
    if (!credentials) throw new ChatError(503, CHAT_UNAVAILABLE)
    return createQuota(credentials.url, credentials.token, getChatTimeout()).read(request)
  })
}
