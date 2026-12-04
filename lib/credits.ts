import { Redis } from '@upstash/redis'

// A brand-new account gets one full report. Accounts that already have a balance keep it.
export const NEW_USER_CREDITS = 1

const REST_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const REST_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN

export const redis = REST_URL && REST_TOKEN
  ? new Redis({ url: REST_URL, token: REST_TOKEN })
  : null

const key = (userId: string) => `credits:${userId}`

export async function kvGet(k: string): Promise<number | null> {
  if (!redis) return null
  try { return await redis.get<number>(k) } catch { return null }
}

export async function kvSet(k: string, value: number): Promise<void> {
  if (!redis) return
  try { await redis.set(k, value) } catch { /* silent */ }
}

/** Current balance; a first visit creates the account with NEW_USER_CREDITS. */
export async function getCredits(userId: string): Promise<number> {
  if (!redis) return NEW_USER_CREDITS
  await redis.set(key(userId), NEW_USER_CREDITS, { nx: true })
  return Number(await redis.get<number>(key(userId))) || 0
}

// check and take in one step, so two parallel requests can never spend the same credit
const SPEND = `
local c = redis.call('GET', KEYS[1])
if not c then c = ARGV[2] end
c = tonumber(c)
local n = tonumber(ARGV[1])
if c < n then return -1 end
redis.call('SET', KEYS[1], c - n)
return c - n`

/** Takes `amount` credits. Returns the new balance, or null when there are not enough. */
export async function spendCredits(userId: string, amount: number): Promise<number | null> {
  if (!redis) return NEW_USER_CREDITS
  const left = Number(await redis.eval(SPEND, [key(userId)], [String(amount), String(NEW_USER_CREDITS)]))
  return left < 0 ? null : left
}

export async function addCredits(userId: string, amount: number): Promise<number> {
  if (!redis) return NEW_USER_CREDITS + amount
  await redis.set(key(userId), NEW_USER_CREDITS, { nx: true })
  return Number(await redis.incrby(key(userId), amount))
}

/** Marks a Stripe session as credited. True only for the first caller (webhook or verify). */
export async function claimSession(sessionId: string): Promise<boolean> {
  if (!redis) return true
  const r = await redis.set(`processed:${sessionId}`, '1', { nx: true, ex: 60 * 60 * 24 * 90 })
  return r === 'OK'
}
