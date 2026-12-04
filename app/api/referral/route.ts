import { NextRequest, NextResponse } from 'next/server'
import { auth, clerkClient } from '@clerk/nextjs/server'
import { addCredits, redis } from '@/lib/credits'

const REFERRAL_BONUS = 1          // one full report for each side
const NEW_ACCOUNT_MS = 48 * 3600_000 // only a fresh account can redeem a link
const MAX_PER_REFERRER = 20        // bonuses per referrer per 30 days (stops account farming)


export async function POST(req: NextRequest) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  let body: { refCode?: string }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid body' }, { status: 400 }) }

  const { refCode } = body
  if (!refCode || typeof refCode !== 'string' || !/^[a-zA-Z0-9_-]{6,32}$/.test(refCode)) {
    return NextResponse.json({ error: 'Invalid referral code' }, { status: 400 })
  }

  // Referral code = userId with 'user_' stripped
  const referrerId = `user_${refCode}`

  if (referrerId === userId) {
    return NextResponse.json({ error: 'Cannot refer yourself' }, { status: 400 })
  }

  if (!redis) return NextResponse.json({ ok: false, error: 'Storage unavailable' }, { status: 503 })

  // Each new user can only use one referral
  try {
    const client = await clerkClient()
    const me = await client.users.getUser(userId)
    if (Date.now() - me.createdAt > NEW_ACCOUNT_MS) return NextResponse.json({ ok: false, error: 'Only for new accounts' })
    await client.users.getUser(referrerId) // the referrer must exist
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid referral' }, { status: 400 })
  }

  if (await redis.set(`referral:used:${userId}`, referrerId, { nx: true, ex: 60 * 60 * 24 * 365 }) !== 'OK') {
    return NextResponse.json({ ok: false, error: 'Already used a referral' })
  }
  const monthKey = `referral:month:${referrerId}`
  const given = await redis.incr(monthKey)
  if (given === 1) await redis.expire(monthKey, 60 * 60 * 24 * 30)
  if (given > MAX_PER_REFERRER) {
    const newCredits = await addCredits(userId, REFERRAL_BONUS)
    return NextResponse.json({ ok: true, credits: newCredits })
  }
  await addCredits(referrerId, REFERRAL_BONUS)
  const newCredits = await addCredits(userId, REFERRAL_BONUS)
  await redis.incr(`referral:count:${referrerId}`)

  return NextResponse.json({ ok: true, credits: newCredits })
}
