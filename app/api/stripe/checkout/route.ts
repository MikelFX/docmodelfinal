import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import Stripe from 'stripe'
import { planById, priceOf, Currency } from '@/lib/plans'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

export async function POST(req: NextRequest) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Nepřihlášen' }, { status: 401 })

  let body: { plan?: unknown; currency?: unknown; back?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid body' }, { status: 400 }) }
  const plan = planById(body.plan)
  if (!plan) return NextResponse.json({ error: 'Neplatný balíček.' }, { status: 400 })
  const currency: Currency = body.currency === 'eur' ? 'eur' : 'czk'
  // where to return after paying: only a path of this app (e.g. back to the analysis being unlocked)
  const back = typeof body.back === 'string' && /^\/[A-Za-z0-9/_?=&.-]*$/.test(body.back) && !body.back.startsWith('//') ? body.back : '/app'

  const origin = req.headers.get('origin') || 'http://localhost:3000'
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency,
          unit_amount: priceOf(plan, currency) * 100,
          product_data: { name: `DocThink — ${plan.credits} kreditů` },
        },
      }],
      success_url: `${origin}/koupit/success?credits=${plan.credits}&session_id={CHECKOUT_SESSION_ID}&back=${encodeURIComponent(back)}`,
      cancel_url: `${origin}/koupit`,
      metadata: { userId, credits: String(plan.credits), plan: plan.id },
    })
    return NextResponse.json({ url: session.url })
  } catch (err: any) {
    console.error('[Stripe]', err.message)
    return NextResponse.json({ error: 'Platbu se nepodařilo založit.' }, { status: 500 })
  }
}
