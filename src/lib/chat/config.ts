export function boundedSetting(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name])
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback
}

export function getChatTimeout() {
  return boundedSetting('CHAT_TIMEOUT_MS', 25_000, 5_000, 45_000)
}

export function getChatCredentials(env: Readonly<Record<string, string | undefined>> = process.env) {
  const apiKey = env.GEMINI_API_KEY?.trim()
  const model = env.GEMINI_MODEL?.trim()
  const url = env.UPSTASH_REDIS_REST_URL?.trim()
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim()
  if (!apiKey || !model || !url || !token || !/^https:\/\//i.test(url)) return undefined
  return { apiKey, model, url, token }
}
