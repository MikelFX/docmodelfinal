import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { anthropic, MODEL } from '@/lib/anthropic'
import { redis, spendCredits, addCredits, getCredits } from '@/lib/credits'
import {
  SYSTEM_ANALYZE, normalize, parseJson, preview, report, saveAnalysis, validId,
  unKey, PRICES, FREE_CHAT_QUESTIONS, CHAT_PACK, TTL,
} from '@/lib/analysis'

export const maxDuration = 60

const RATE_WINDOW_SEC = 60 * 60 // 1 hour
const RATE_LIMIT_ANON = 3       // per hour per IP
const RATE_LIMIT_AUTH = 60      // per hour per user
// free previews: without an account per IP, with an account per user, both over 30 days
const FREE_ANON = 3
const FREE_SIGNED = 15
const MONTH = 60 * 60 * 24 * 30

async function checkRateLimit(identifier: string, limit: number): Promise<boolean> {
  if (!redis) return true
  const key = `rl:docguard:${identifier}`
  try {
    const count = await redis.incr(key)
    if (count === 1) await redis.expire(key, RATE_WINDOW_SEC)
    return count <= limit
  } catch (err) {
    // the store being down must not take the whole analysis down with it
    console.error('[docguard] rate limit store failed', err)
    return true
  }
}

/** How many free previews this caller already used in the last 30 days (without counting this one). */
async function freeUsed(key: string): Promise<number> {
  if (!redis) return 0
  try { return Number(await redis.get<number>(key)) || 0 } catch { return 0 }
}
async function countFree(key: string) {
  if (!redis) return
  try { const n = await redis.incr(key); if (n === 1) await redis.expire(key, MONTH) } catch { /* not critical */ }
}

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    'unknown'
  )
}

function validateContent(content: unknown): string | null {
  if (typeof content !== 'string') return null
  const trimmed = content.trim()
  if (trimmed.length === 0 || trimmed.length > 50000) return null
  return trimmed
}

function validateBase64(b64: unknown): boolean {
  if (typeof b64 !== 'string') return false
  // base64 chars only, reasonable size (max ~7MB decoded ≈ ~9.5MB base64)
  if (b64.length > 10_000_000) return false
  return /^[A-Za-z0-9+/]+=*$/.test(b64.slice(0, 100))
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export async function POST(req: NextRequest) {
  try {
    return await handle(req)
  } catch (err) {
    // an unhandled error used to end as an empty 500, which the app showed as
    // "Unexpected end of JSON input"
    console.error('[docguard] failed', err)
    return NextResponse.json({ error: 'Analýza se nepovedla. Zkuste to prosím znovu za chvíli.' }, { status: 500 })
  }
}

async function handle(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'Service unavailable.' }, { status: 503 })
  }

  // Auth check
  let userId: string | null = null
  try {
    const session = await auth()
    userId = session.userId ?? null
  } catch { /* unauthenticated */ }

  // Rate limiting
  const rateLimitId = userId ?? `ip:${getClientIp(req)}`
  const rateLimit = userId ? RATE_LIMIT_AUTH : RATE_LIMIT_ANON
  const allowed = await checkRateLimit(rateLimitId, rateLimit)
  if (!allowed) {
    return NextResponse.json({ error: 'Příliš mnoho požadavků. Zkuste to za hodinu.' }, { status: 429 })
  }

  // Parse and validate body
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const { content, imageBase64, imageType, chatHistory, userMessage, pages, analysisId } = body

  // ── CHAT MODE ──────────────────────────────────────────────────────────────
  if (userMessage !== undefined) {
    // Chat requires auth
    if (!userId) {
      return NextResponse.json({ error: 'Pro chat se přihlas.' }, { status: 401 })
    }
    if (typeof userMessage !== 'string' || userMessage.trim().length === 0 || userMessage.length > 2000) {
      return NextResponse.json({ error: 'Invalid message.' }, { status: 400 })
    }
    const hasPages = Array.isArray(pages) && pages.length > 0
    if (!content && !imageBase64 && !hasPages) {
      return NextResponse.json({ error: 'Missing document.' }, { status: 400 })
    }

    // 2 questions per analysis are free, then a credit buys 10 more (POST /api/docguard/unlock, what: 'chat')
    let chatKey: string | null = null
    if (redis && validId(analysisId)) {
      chatKey = `chat:${analysisId}:${userId}`
      const [asked, bought] = await Promise.all([
        redis.get<number>(chatKey), redis.get<number>(`chatq:${analysisId}:${userId}`),
      ])
      const allowed = FREE_CHAT_QUESTIONS + (Number(bought) || 0)
      if ((Number(asked) || 0) >= allowed) {
        return NextResponse.json({ error: `Další ${CHAT_PACK} otázek k této smlouvě za ${PRICES.chat} kredit.`, code: 'chat_pack' }, { status: 402 })
      }
    } else if (redis) {
      return NextResponse.json({ error: 'Chat patří k rozboru. Spusťte nejdřív rozbor.', code: 'no_analysis' }, { status: 400 })
    }

    const docContext = typeof content === 'string'
      ? `DOKUMENT:\n${content.slice(0, 6000)}`
      : '[Dokument byl nahrán jako obrázek]'

    const systemPrompt = `Jsi DocThink — AI asistent pro smlouvy. Uživatel se ptá na dokument, který byl právě analyzován.

PRAVIDLA:
- Odpovídej stručně a věcně — 2-4 věty pokud není nutné více.
- Vycházej POUZE z obsahu dokumentu. Nevymýšlej informace, které tam nejsou.
- Pokud se otázka netýká dokumentu nebo jde o obecnou právní radu, odpověz: "To přesahuje rozsah tohoto dokumentu — pro takovou otázku doporučuji konzultaci s advokátem."
- Nikdy nepředstírej, že jsi právník. Při závažných situacích vždy doporuč odborníka.
- Žádný markdown. Pouze čistý text.
- Odpovídej v jazyce uživatelovy otázky.`

    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = []

    if (Array.isArray(chatHistory) && chatHistory.length > 0) {
      const safeHistory = chatHistory
        .slice(-10)
        .filter(m => m && typeof m.role === 'string' && typeof m.content === 'string')
        .map(m => ({ role: m.role as 'user' | 'assistant', content: String(m.content).slice(0, 4000) }))

      messages.push({ role: 'user', content: `Kontext dokumentu:\n${docContext}` })
      messages.push({ role: 'assistant', content: 'Rozumím, jsem připraven odpovídat na otázky o tomto dokumentu.' })
      messages.push(...safeHistory)
    } else {
      messages.push({ role: 'user', content: `${docContext}\n\n---\n\n${userMessage.trim()}` })
    }

    if (messages[messages.length - 1]?.role !== 'user' || messages.length > 2) {
      messages.push({ role: 'user', content: userMessage.trim() })
    }

    try {
      const stream = await anthropic.messages.stream({
        model: MODEL,
        max_tokens: 2048,
        system: systemPrompt,
        messages,
      })

      if (chatKey && redis) {
        await redis.incr(chatKey).then(n => n === 1 ? redis!.expire(chatKey!, TTL) : 0).catch(() => {})
      }
      const encoder = new TextEncoder()
      const readable = new ReadableStream({
        async start(controller) {
          try {
            for await (const chunk of stream) {
              if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
                controller.enqueue(encoder.encode(chunk.delta.text))
              }
            }
          } finally {
            controller.close()
          }
        },
      })

      return new Response(readable, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-cache, no-store',
        },
      })
    } catch (err: any) {
      return NextResponse.json({ error: 'AI server error.' }, { status: 502 })
    }
  }

  // ── ANALYZE MODE ───────────────────────────────────────────────────────────
  const validContent = content !== undefined ? validateContent(content) : null
  const hasImage = imageBase64 !== undefined
  const hasPages = Array.isArray(pages) && pages.length > 0

  if (!validContent && !hasImage && !hasPages) {
    return NextResponse.json({ error: 'Missing content or image.' }, { status: 400 })
  }

  if (hasImage && !hasPages) {
    if (!validateBase64(imageBase64)) {
      return NextResponse.json({ error: 'Invalid image data.' }, { status: 400 })
    }
    if (!ALLOWED_IMAGE_TYPES.includes(String(imageType))) {
      return NextResponse.json({ error: 'Unsupported image type.' }, { status: 400 })
    }
  }

  if (hasPages) {
    const pagesArr = pages as { base64: string; type: string }[]
    if (pagesArr.length > 10) {
      return NextResponse.json({ error: 'Maximum 10 pages allowed.' }, { status: 400 })
    }
    for (const p of pagesArr) {
      if (!validateBase64(p.base64) || !ALLOWED_IMAGE_TYPES.includes(p.type)) {
        return NextResponse.json({ error: 'Invalid image data.' }, { status: 400 })
      }
    }
  }

  // Free previews are limited on the server (the old limit lived only in the browser).
  // Past the monthly free previews, a signed-in user's analysis costs 1 credit and comes back as the full report.
  const freeKey = userId ? `free:u:${userId}` : `free:ip:${getClientIp(req)}`
  const used = await freeUsed(freeKey)
  let paid = false
  if (!userId && used >= FREE_ANON) {
    return NextResponse.json({ error: 'Bezplatné rozbory bez účtu jsou vyčerpané. Přihlaste se.', code: 'anon_limit' }, { status: 402 })
  }
  if (userId && used >= FREE_SIGNED) {
    if (await spendCredits(userId, PRICES.report) === null) {
      return NextResponse.json({ error: 'Měsíční bezplatné rozbory jsou vyčerpané a nemáte kredit.', code: 'no_credits' }, { status: 402 })
    }
    paid = true
  }

  try {
    let messageContent: any
    const ask = 'Identifikuj pouze rizika, která jsou v dokumentu skutečně přítomna, s doslovnými citacemi. Vrať JSON přesně podle zadané struktury.'

    if (hasPages) {
      const pagesArr = pages as { base64: string; type: string }[]
      messageContent = [
        ...pagesArr.map(p => ({
          type: 'image',
          source: { type: 'base64', media_type: p.type as 'image/jpeg', data: p.base64 },
        })),
        { type: 'text', text: `Rozeber tento dokument (${pagesArr.length} ${pagesArr.length === 1 ? 'strana' : pagesArr.length < 5 ? 'strany' : 'stran'}) jako jeden celek. ${ask}` },
      ]
    } else if (hasImage) {
      messageContent = [
        { type: 'image', source: { type: 'base64', media_type: String(imageType) as 'image/jpeg', data: String(imageBase64) } },
        { type: 'text', text: `Rozeber tento dokument na obrázku. ${ask}` },
      ]
    } else {
      messageContent = `Rozeber tento dokument. ${ask}\n\nDOKUMENT:\n${validContent!.slice(0, 30000)}`
    }

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 6000,
      system: SYSTEM_ANALYZE,
      messages: [{ role: 'user', content: messageContent }],
    })
    const rawText = response.content.find(b => b.type === 'text')?.text ?? ''
    const full = normalize(parseJson(rawText))
    const id = await saveAnalysis(full, userId)
    await countFree(freeKey)

    let remainingCredits: number | null = null
    if (userId) remainingCredits = await getCredits(userId)
    if (paid && id && redis) await redis.hset(unKey(id, userId!), { report: 1 }).then(() => redis!.expire(unKey(id, userId!), TTL)).catch(() => {})

    if (redis) {
      const today = new Date().toISOString().slice(0, 10)
      await Promise.all([
        redis.incr('stats:analyses:total'),
        redis.incr(`stats:analyses:date:${today}`),
        userId ? redis.sadd(`stats:users:active:${today}`, userId) : Promise.resolve(0),
      ]).catch(() => {})
    }

    const body = paid && id ? report(id, full) : preview(id, full)
    return NextResponse.json({
      ...body,
      _credits: remainingCredits,
      _freeLeft: Math.max(0, (userId ? FREE_SIGNED : FREE_ANON) - used - 1),
    })
  } catch (err: any) {
    if (paid && userId) await addCredits(userId, PRICES.report).catch(() => {})
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'AI vrátila neplatnou odpověď. Zkuste to znovu.' }, { status: 502 })
    }
    const status = err.status === 429 ? 429 : 502
    return NextResponse.json({ error: 'Rozbor selhal. Zkuste to znovu.' }, { status })
  }
}
