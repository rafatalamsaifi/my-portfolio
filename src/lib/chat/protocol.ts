export const chatModes = ['portfolio', 'general'] as const
export type ChatMode = (typeof chatModes)[number]
export type ChatMessage = { role: 'user' | 'assistant'; content: string }

export const MAX_USER_CHARS = 2_000
export const MAX_REPLY_CHARS = 16_000
export const MAX_HISTORY_MESSAGES = 8
export const MAX_HISTORY_BYTES = 22_000
export const MAX_BODY_BYTES = 64_000

export type ChatRequest = { mode: ChatMode; message: string; history: ChatMessage[] }
export type ChatQuota = { limit: number; remaining: number; resetsAt: number }
export type ChatLimit = 'visitor_daily' | 'global_daily' | 'global_minute' | 'provider_quota' | 'concurrent'
export type ChatIssue = { message: string; retryAfter?: number; retryAt?: number; limit?: ChatLimit; status?: number }
export type ChatEvent =
  | { type: 'quota'; quota: ChatQuota }
  | { type: 'delta'; text: string }
  | { type: 'done'; truncated?: boolean }
  | ({ type: 'error' } & ChatIssue)

export function isChatQuota(value: unknown): value is ChatQuota {
  if (!value || typeof value !== 'object' || !('limit' in value) || !('remaining' in value) || !('resetsAt' in value)) return false
  const { limit, remaining, resetsAt } = value
  return typeof limit === 'number' && Number.isInteger(limit) && limit > 0 && limit <= 200 &&
    typeof remaining === 'number' && Number.isInteger(remaining) && remaining >= 0 && remaining <= limit &&
    typeof resetsAt === 'number' && Number.isSafeInteger(resetsAt) && resetsAt > 0
}

export function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object' || !('role' in value) || !('content' in value)) return false
  if (value.role !== 'user' && value.role !== 'assistant') return false
  return typeof value.content === 'string' && !!value.content.trim() &&
    value.content.length <= (value.role === 'user' ? MAX_USER_CHARS : MAX_REPLY_CHARS)
}

export function recentHistory(messages: ChatMessage[]): ChatMessage[] {
  const result: ChatMessage[] = []
  const encoder = new TextEncoder()
  let bytes = 0
  for (let index = messages.length - 2; index >= 0 && result.length < MAX_HISTORY_MESSAGES; index -= 2) {
    const user = messages[index]
    const assistant = messages[index + 1]
    if (user.role !== 'user' || assistant.role !== 'assistant') break
    bytes += encoder.encode(JSON.stringify([user, assistant])).length
    if (bytes > MAX_HISTORY_BYTES) break
    result.unshift(user, assistant)
  }
  return result
}
