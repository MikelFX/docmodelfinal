import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { getCredits } from '@/lib/credits'

// Credits only change on the server (analysis unlocks, chat packs, Stripe). There is no client "spend".
export async function GET() {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  return NextResponse.json({ credits: await getCredits(userId) })
}
