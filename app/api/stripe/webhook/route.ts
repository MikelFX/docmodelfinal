import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { addCredits, claimSession, redis } from '@/lib/credits'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)


export async function POST(req: NextRequest) {
  const body = await req.text()
  const sig = req.headers.get('stripe-signature')

  if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Missing webhook secret' }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET)
  } catch (err: any) {
    console.error('[webhook] Invalid signature:', err.message)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const userId = session.metadata?.userId
    const credits = parseInt(session.metadata?.credits || '0', 10)

    if (!userId || !credits) {
      console.error('[webhook] Missing metadata:', session.metadata)
      return NextResponse.json({ error: 'Missing metadata' }, { status: 400 })
    }

    // Idempotency: the webhook and /verify both credit a session; only the first one counts
    if (!(await claimSession(session.id))) {
      return NextResponse.json({ received: true })
    }

    try {
      const newTotal = await addCredits(userId, credits)
      console.log(`[webhook] +${credits} credits for ${userId} → total ${newTotal}`)
    } catch (err: any) {
      console.error('[webhook] KV error:', err.message)
      await redis?.del(`processed:${session.id}`).catch(() => {}) // let Stripe's retry credit it
      return NextResponse.json({ error: 'KV error' }, { status: 500 })
    }
  }

  return NextResponse.json({ received: true })
}
