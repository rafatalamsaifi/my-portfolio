import { createHmac, randomUUID } from 'node:crypto'
import { isIP } from 'node:net'
import { Redis } from '@upstash/redis'
import { boundedSetting } from './config'
import { ChatError } from './request'
import type { ChatLimit, ChatQuota } from './protocol'

const pacificDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
})

export function pacificWindow(now: number) {
  const day = pacificDate.format(now)
  let low = now
  let high = now + 26 * 60 * 60_000
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2)
    if (pacificDate.format(middle) === day) low = middle
    else high = middle
  }
  return { day: day.replaceAll('/', '-'), resetsAt: high }
}

// All counters and leases are checked and reserved in a single Redis operation.
export const RESERVE_QUOTA = `
local now, reset, lease = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3])
local id = ARGV[4]
local function oldest(key)
  return tonumber(redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')[2])
end
local function full(key, since, limit)
  redis.call('ZREMRANGEBYSCORE', key, '-inf', since)
  return redis.call('ZCARD', key) >= limit
end
local visitorUsed = tonumber(redis.call('GET', KEYS[1]) or '0')
if visitorUsed >= tonumber(ARGV[5]) then return {1, reset - now, visitorUsed} end
if tonumber(redis.call('GET', KEYS[2]) or '0') >= tonumber(ARGV[6]) then return {2, reset - now, visitorUsed} end
if full(KEYS[3], now - 60000, tonumber(ARGV[7])) then return {3, oldest(KEYS[3]) + 60000 - now, visitorUsed} end
if full(KEYS[4], now, tonumber(ARGV[8])) then return {4, oldest(KEYS[4]) - now, visitorUsed} end
if full(KEYS[5], now, 1) then return {5, oldest(KEYS[5]) - now, visitorUsed} end
for i = 1, 2 do
  redis.call('INCR', KEYS[i])
  redis.call('PEXPIREAT', KEYS[i], reset)
end
redis.call('ZADD', KEYS[3], now, id)
redis.call('PEXPIRE', KEYS[3], 61000)
for i = 4, 5 do
  redis.call('ZADD', KEYS[i], now + lease, id)
  redis.call('PEXPIRE', KEYS[i], lease + 1000)
end
return {0, 0, visitorUsed + 1}
`

const RELEASE_QUOTA = `
redis.call('ZREM', KEYS[1], ARGV[1])
redis.call('ZREM', KEYS[2], ARGV[1])
return 1
`

const prefix = '{portfolio-chat}:v1'
const limits: Record<number, { code: ChatLimit; message: string }> = {
  1: { code: 'visitor_daily', message: 'Daily chat limit reached.' },
  2: { code: 'global_daily', message: 'The assistant has reached its shared daily chat limit.' },
  3: { code: 'global_minute', message: 'The assistant has reached its shared per-minute chat limit.' },
  4: { code: 'concurrent', message: 'The assistant is busy with other replies.' },
  5: { code: 'concurrent', message: 'A reply is already in progress.' },
}

export function visitorQuota(request: Request, token: string) {
  const ip = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') : null
  const host = new URL(request.url).hostname
  const local = process.env.NODE_ENV === 'development' && process.env.VERCEL !== '1' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(host)
  // Keep existing production keys so the upgrade cannot reset usage mid-day.
  const visitor = createHmac('sha256', token).update(ip && isIP(ip) ? ip : 'unknown-visitor').digest('hex')
  return {
    visitor: local ? `dev:${visitor}` : visitor,
    limit: local ? boundedSetting('CHAT_DEV_VISITOR_DAILY_LIMIT', 200, 1, 200)
      : boundedSetting('CHAT_VISITOR_DAILY_LIMIT', 25, 1, 25),
  }
}

export function createQuota(url: string, token: string, timeoutMs: number) {
  const redis = new Redis({
    url, token, retry: false, enableAutoPipelining: false, signal: () => AbortSignal.timeout(2_500),
  })
  const dayLimit = boundedSetting('CHAT_GLOBAL_DAILY_LIMIT', 450, 1, 450)
  const minuteLimit = boundedSetting('CHAT_GLOBAL_MINUTE_LIMIT', 12, 1, 12)
  const concurrency = boundedSetting('CHAT_GLOBAL_CONCURRENCY', 4, 1, 4)

  function identify(request: Request) {
    const { visitor, limit } = visitorQuota(request, token)
    const now = Date.now()
    const { day, resetsAt } = pacificWindow(now)
    const key = `${prefix}:day:${day}:${visitor}`
    const snapshot = (used: number): ChatQuota => {
      if (!Number.isSafeInteger(used) || used < 0) throw new Error('Invalid quota count')
      return { limit, remaining: Math.max(0, limit - used), resetsAt }
    }
    return { visitor, limit, now, day, resetsAt, key, snapshot }
  }

  async function read(request: Request) {
    const { key, snapshot } = identify(request)
    return snapshot((await redis.get<number>(key)) ?? 0)
  }

  async function reserve(request: Request) {
    const { visitor, limit, now, day, resetsAt, key, snapshot } = identify(request)
    const id = randomUUID()
    const active = [`${prefix}:active`, `${prefix}:active:${visitor}`]
    const result = await redis.eval(RESERVE_QUOTA, [
      key, `${prefix}:day:${day}`, `${prefix}:minute`, ...active,
    ], [now, resetsAt, timeoutMs + 5_000, id, limit, dayLimit, minuteLimit, concurrency])
    if (!Array.isArray(result) || result.length !== 3 || !result.every(Number.isFinite) ||
      ![0, 1, 2, 3, 4, 5].includes(result[0])) throw new Error('Invalid quota response')
    const [status, wait, used] = result as [number, number, number]
    const quota = snapshot(used)
    if (status !== 0) {
      const { message, code } = limits[status]
      const retryAt = now + wait
      throw new ChatError(429, message, Math.max(1, Math.ceil((retryAt - Date.now()) / 1000)), code, retryAt, quota)
    }
    return { quota, release: async () => { await redis.eval(RELEASE_QUOTA, active, [id]) } }
  }
  return { read, reserve }
}
