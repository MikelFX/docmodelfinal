// Paid outputs of one analysis. Credits are taken here, on the server, and returned when the work fails.
// Something already unlocked by this user is returned again for free.
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { anthropic, MODEL } from '@/lib/anthropic'
import { redis, spendCredits, addCredits, getCredits } from '@/lib/credits'
import { loadAnalysis, validId, unKey, report, preview, parseJson, PRICES, CHAT_PACK, TTL, Unlock, FullAnalysis } from '@/lib/analysis'

export const maxDuration = 60

const WHAT: Unlock[] = ['report', 'fix', 'email', 'chat']

function risksForPrompt(a: FullAnalysis) {
  return a.risks.map((r, i) => `${i + 1}. [${r.level}] ${r.title}\nCitace: ${r.quote || '(chybí v textu)'}\nDopad: ${r.description}\nCo chtít: ${r.negotiate}`).join('\n\n')
}

async function makeFix(a: FullAnalysis) {
  const res = await anthropic.messages.create({
    model: MODEL, max_tokens: 5000,
    system: `Jsi zkušený smluvní právník, který hájí zájmy svého klienta, ale navrhuje férová a pro druhou stranu přijatelná znění.
Dostaneš sporná ustanovení smlouvy. Ke každému navrhni nové znění, které jde rovnou vložit do smlouvy místo původního.
Piš ve stejném jazyce jako citace. Zachovej číslování článků. U chybějících ustanovení navrhni nový článek.
Vrať POUZE JSON: {"changes":[{"title":"…","original":"doslovná původní citace nebo prázdně","proposed":"nové znění","why":"1 věta proč"}],"note":"1–2 věty, jak úpravy druhé straně předložit"}`,
    messages: [{ role: 'user', content: `Typ: ${a.docType}\nDruhá strana: ${a.otherParty || 'neuvedena'}\n\nSPORNÁ USTANOVENÍ:\n${risksForPrompt(a)}\n\nCHYBÍ:\n${a.missing.join('\n') || '-'}` }],
  })
  const j = parseJson(res.content.find(b => b.type === 'text')?.text ?? '')
  const changes = (Array.isArray(j.changes) ? j.changes : []).slice(0, 10).map((c: any) => ({
    title: String(c?.title ?? '').slice(0, 160), original: String(c?.original ?? '').slice(0, 1200),
    proposed: String(c?.proposed ?? '').slice(0, 2000), why: String(c?.why ?? '').slice(0, 400),
  })).filter((c: any) => c.proposed)
  if (!changes.length) throw new SyntaxError('empty')
  return { changes, note: String(j.note ?? '').slice(0, 500) }
}

async function makeEmail(a: FullAnalysis) {
  const res = await anthropic.messages.create({
    model: MODEL, max_tokens: 2500,
    system: `Napiš zdvořilý, věcný e-mail druhé straně smlouvy s žádostí o úpravy. Klient chce smlouvu uzavřít, jen za férových podmínek.
Bez výhrůžek, bez právnického žargonu, konkrétně: u každého bodu odkaz na článek, co vadí a jaké řešení navrhujeme. Krátký úvod a závěr. Podpis jen "[Vaše jméno]".
Piš ve stejném jazyce jako citace. Vrať POUZE JSON: {"subject":"…","body":"…"}`,
    messages: [{ role: 'user', content: `Typ: ${a.docType}\nDruhá strana: ${a.otherParty || 'neuvedena'}\n\nBODY K ÚPRAVĚ:\n${risksForPrompt(a)}\n\nCHYBÍ:\n${a.missing.join('\n') || '-'}` }],
  })
  const j = parseJson(res.content.find(b => b.type === 'text')?.text ?? '')
  const body = String(j.body ?? '').slice(0, 6000)
  if (!body) throw new SyntaxError('empty')
  return { subject: String(j.subject ?? '').slice(0, 200), body }
}

export async function POST(req: NextRequest) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Pro odemčení se přihlaste.', code: 'sign_in' }, { status: 401 })
  if (!redis) return NextResponse.json({ error: 'Služba je dočasně nedostupná.' }, { status: 503 })

  let body: { id?: unknown; what?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid body' }, { status: 400 }) }
  const { id, what } = body
  if (!validId(id) || !WHAT.includes(what as Unlock)) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  const w = what as Unlock

  const rec = await loadAnalysis(id)
  if (!rec) return NextResponse.json({ error: 'Rozbor už není uložený (držíme ho 30 dní). Spusťte ho prosím znovu.', code: 'expired' }, { status: 404 })
  // a rozbor made with an account belongs to it; one made without an account goes to whoever signs in with its id
  if (rec.owner && rec.owner !== userId) return NextResponse.json({ error: 'Tento rozbor patří jinému účtu.' }, { status: 403 })

  const uk = unKey(id, userId)
  const done = w === 'chat' ? null : await redis.hget<unknown>(uk, w)
  const fixDone = w === 'report' ? await redis.hget<unknown>(uk, 'fix') : null
  const reportOut = report(id, rec.full)

  // already paid: hand it out again
  if (done || fixDone) {
    const extra = done && done !== 1 && done !== '1' ? (typeof done === 'string' ? JSON.parse(done) : done) : null
    return NextResponse.json({ report: reportOut, [w]: extra ?? undefined, credits: await getCredits(userId) })
  }

  // one unlock at a time per analysis and user (a double tap must not charge twice)
  const lock = `lock:${uk}:${w}`
  if (await redis.set(lock, '1', { nx: true, ex: 90 }) !== 'OK') {
    return NextResponse.json({ error: 'Už to připravujeme, chvilku strpení.' }, { status: 409 })
  }
  try {
    const left = await spendCredits(userId, PRICES[w])
    if (left === null) {
      return NextResponse.json({ error: `Potřebujete ${PRICES[w]} ${PRICES[w] === 1 ? 'kredit' : 'kredity'}.`, code: 'no_credits', need: PRICES[w], credits: await getCredits(userId) }, { status: 402 })
    }
    try {
      let out: unknown = 1
      if (w === 'fix') out = await makeFix(rec.full)
      if (w === 'email') out = await makeEmail(rec.full)
      if (w === 'chat') {
        const k = `chatq:${id}:${userId}`
        await redis.incrby(k, CHAT_PACK); await redis.expire(k, TTL)
        return NextResponse.json({ chat: { added: CHAT_PACK }, credits: left })
      }
      // the corrected wording includes the full report
      await redis.hset(uk, w === 'fix' ? { fix: JSON.stringify(out), report: 1 } : { [w]: w === 'report' ? 1 : JSON.stringify(out) })
      await redis.expire(uk, TTL)
      if (rec.owner === null) await redis.set(`an:${id}`, JSON.stringify({ ...rec, owner: userId }), { ex: TTL }).catch(() => {})
      return NextResponse.json({ report: reportOut, [w]: w === 'report' ? undefined : out, credits: left })
    } catch (err) {
      console.error('[unlock] failed', w, err)
      const back = await addCredits(userId, PRICES[w])
      return NextResponse.json({ error: 'Nepovedlo se to. Kredit jsme vrátili, zkuste to znovu.', credits: back }, { status: 502 })
    }
  } finally {
    await redis.del(lock).catch(() => {})
  }
}

const parse = (v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v)

/** Re-opens an analysis by its id (after sign-in, after paying, from history): the free part,
 *  or everything this user already unlocked. */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')
  if (!validId(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
  const rec = await loadAnalysis(id)
  if (!rec) return NextResponse.json({ error: 'Rozbor už není uložený.', code: 'expired' }, { status: 404 })
  const { userId } = await auth()
  if (rec.owner && rec.owner !== userId) return NextResponse.json({ error: 'Tento rozbor patří jinému účtu.' }, { status: 403 })
  const got = userId && redis ? ((await redis.hgetall<Record<string, unknown>>(unKey(id, userId))) ?? {}) : {}
  const out: Record<string, unknown> = { analysis: got.report ? report(id, rec.full) : preview(id, rec.full) }
  if (got.fix) out.fix = parse(got.fix)
  if (got.email) out.email = parse(got.email)
  if (userId) out.credits = await getCredits(userId)
  return NextResponse.json(out)
}

/** Deletes an analysis from the server at once (owner 2026-12-17: „Smazat ze serveru“), instead of
 *  waiting for the 30-day expiry: the analysis, what this user unlocked of it, its chat counters and,
 *  when given, the share link made from it. An analysis made with an account can be deleted only by
 *  that account; one made without an account by whoever holds its link (the same people who can open it).
 *  The history in the browser is separate and stays. */
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')
  if (!validId(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
  if (!redis) return NextResponse.json({ error: 'Služba je dočasně nedostupná.' }, { status: 503 })
  const share = req.nextUrl.searchParams.get('share')
  const shareKey = share && /^[a-f0-9]{12}$/.test(share) ? `share:${share}` : null
  const { userId } = await auth()
  const rec = await loadAnalysis(id)
  if (rec?.owner && rec.owner !== userId) return NextResponse.json({ error: 'Tento rozbor patří jinému účtu.' }, { status: 403 })
  const keys = [`an:${id}`]
  if (userId) keys.push(unKey(id, userId), `chat:${id}:${userId}`, `chatq:${id}:${userId}`)
  if (shareKey) keys.push(shareKey)
  await redis.del(...keys)
  return NextResponse.json({ deleted: true })
}
