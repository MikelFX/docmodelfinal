import { NextRequest, NextResponse } from 'next/server'
import { Redis } from '@upstash/redis'

// Daily touch of the Upstash database: free databases are archived after a long
// stretch without any request, which took the credits store down once already.
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return NextResponse.json({ ok: false, error: 'No database configured.' }, { status: 503 })
  try {
    const redis = new Redis({ url, token })
    const now = new Date().toISOString()
    await redis.set('keepalive:last', now)
    const back = await redis.get<string>('keepalive:last')
    return NextResponse.json({ ok: back === now, at: now })
  } catch (err) {
    console.error('[keepalive] database unreachable', err)
    return NextResponse.json({ ok: false, error: 'Database unreachable.' }, { status: 503 })
  }
}
