import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import Stripe from 'stripe'
import { addCredits, claimSession, getCredits } from '@/lib/credits'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)


export async function POST(req: NextRequest) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  const { sessionId } = await req.json()
  if (!sessionId) return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 })

  let session: Stripe.Checkout.Session
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId)
  } catch (err: any) {
    console.error('[verify] Stripe error:', err.message)
    return NextResponse.json({ error: 'Invalid session' }, { status: 400 })
  }

  if (session.payment_status !== 'paid') {
    return NextResponse.json({ error: 'Not paid yet' }, { status: 402 })
  }

  const metaUserId = session.metadata?.userId
  const credits = parseInt(session.metadata?.credits || '0', 10)

  if (metaUserId !== userId) {
    return NextResponse.json({ error: 'Session does not belong to this user' }, { status: 403 })
  }

  if (!credits) {
    return NextResponse.json({ error: 'No credits in session metadata' }, { status: 400 })
  }

  // Idempotency: the webhook and /verify both credit a session; only the first one counts
  if (!(await claimSession(sessionId))) {
    return NextResponse.json({ credits: await getCredits(userId), alreadyProcessed: true })
  }

  const newTotal = await addCredits(userId, credits)
  console.log(`[verify] +${credits} credits for ${userId} via session ${sessionId} → total ${newTotal}`)

  return NextResponse.json({ credits: newTotal })
}
