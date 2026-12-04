// What one analysis holds, what is free and what a credit unlocks.
import { randomBytes } from 'crypto'
import { redis } from './credits'

export type Level = 'red' | 'yellow'
export interface FullRisk { level: Level; title: string; description: string; quote: string; negotiate: string }
export interface FullAnalysis {
  verdict: 'sign' | 'modify' | 'reject'
  verdictCZ: string
  verdictColor: 'green' | 'yellow' | 'red'
  summary: string
  docType: string
  otherParty: string
  risks: FullRisk[]
  missing: string[]
  recommendation: string
}
export interface StoredAnalysis { v: 1; owner: string | null; created: number; full: FullAnalysis }

export const PRICES = { report: 1, fix: 2, email: 1, chat: 1 } as const
export type Unlock = keyof typeof PRICES
export const FREE_CHAT_QUESTIONS = 2
export const CHAT_PACK = 10
export const TTL = 60 * 60 * 24 * 30

export const anKey = (id: string) => `an:${id}`
export const unKey = (id: string, userId: string) => `un:${id}:${userId}`

export function newId() { return randomBytes(12).toString('base64url') }
export const validId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{16}$/.test(id)

export async function saveAnalysis(full: FullAnalysis, owner: string | null): Promise<string | null> {
  if (!redis) return null
  const id = newId()
  const rec: StoredAnalysis = { v: 1, owner, created: Date.now(), full }
  await redis.set(anKey(id), JSON.stringify(rec), { ex: TTL })
  return id
}

export async function loadAnalysis(id: string): Promise<StoredAnalysis | null> {
  if (!redis) return null
  const raw = await redis.get<StoredAnalysis | string>(anKey(id))
  if (!raw) return null
  return typeof raw === 'string' ? JSON.parse(raw) : raw
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Cleans what the model returned into a FullAnalysis (never trust its shape). */
export function normalize(raw: any): FullAnalysis {
  const verdict = ['sign', 'modify', 'reject'].includes(raw?.verdict) ? raw.verdict : 'modify'
  const color = ({ sign: 'green', modify: 'yellow', reject: 'red' } as const)[verdict as 'sign']
  const risks: FullRisk[] = (Array.isArray(raw?.risks) ? raw.risks : []).slice(0, 6).map((r: any) => ({
    level: r?.level === 'red' ? 'red' : 'yellow',
    title: str(r?.title, 120),
    description: str(r?.description, 700),
    quote: str(r?.quote, 600),
    negotiate: str(r?.negotiate, 500),
  })).filter((r: FullRisk) => r.title)
  // red first, so the free risk is the one that matters most
  risks.sort((a, b) => (a.level === b.level ? 0 : a.level === 'red' ? -1 : 1))
  return {
    verdict, verdictColor: color,
    verdictCZ: str(raw?.verdictCZ, 60) || { sign: 'Lze podepsat', modify: 'Doporučuji upravit', reject: 'Nedoporučuji podepsat' }[verdict as 'sign'],
    summary: str(raw?.summary, 700),
    docType: str(raw?.docType, 80),
    otherParty: str(raw?.otherParty, 120),
    risks,
    missing: (Array.isArray(raw?.missing) ? raw.missing : []).slice(0, 4).map((m: unknown) => str(m, 200)).filter(Boolean),
    recommendation: str(raw?.recommendation, 500),
  }
}

/** The free part: verdict, summary, the most serious risk in full, the other risks by title only. */
export function preview(id: string | null, a: FullAnalysis) {
  return {
    id, locked: true,
    verdict: a.verdict, verdictCZ: a.verdictCZ, verdictColor: a.verdictColor, summary: a.summary,
    docType: a.docType,
    riskCount: a.risks.length,
    redCount: a.risks.filter(r => r.level === 'red').length,
    missingCount: a.missing.length,
    risks: a.risks.map((r, i) => i === 0
      ? { level: r.level, title: r.title, description: r.description, quote: r.quote, negotiate: r.negotiate }
      : { level: r.level, title: r.title, description: '', quote: '', negotiate: '', locked: true }),
    missing: [] as string[],
    recommendation: '',
  }
}

export function report(id: string, a: FullAnalysis) {
  return { id, locked: false, ...a, riskCount: a.risks.length, redCount: a.risks.filter(r => r.level === 'red').length, missingCount: a.missing.length }
}

export const SYSTEM_ANALYZE = `Jsi DocThink — AI asistent pro rozbor smluv a právních dokumentů. Chráníš člověka, který dokument dostal k podpisu.

PRAVIDLA:
- Rozebírej jen to, co v dokumentu skutečně stojí. Nevymýšlej rizika.
- Když dokument není smlouva (faktura, e-mail, prázdný obrázek…), napiš to do "summary" a dej verdict "modify" bez rizik.
- Piš srozumitelně pro člověka bez právního vzdělání, konkrétně: částky, lhůty, sankce.
- Jazyk: piš ve stejném jazyce, jakým je napsaný dokument.

VERDIKT: "sign"/"green" = vyvážená, obvyklá smlouva. "modify"/"yellow" = nevýhodné nebo neobvyklé podmínky, které stojí za úpravu. "reject"/"red" = zneužívající, extrémně jednostranné nebo pravděpodobně protiprávní podmínky.
RIZIKO "red": přímé finanční riziko, neomezené ručení, automatické prodlužování bez výpovědi, nepřiměřené sankce, vzdání se základních práv. "yellow": mírně nevýhodné nebo chybějící ochrana.

U každého rizika:
- "quote": DOSLOVNÁ citace sporného ustanovení z dokumentu (max 400 znaků, včetně čísla článku, je-li uvedeno). Když jde o chybějící věc, prázdný řetězec.
- "description": co to pro uživatele prakticky znamená (konkrétní dopad, ideálně s částkou nebo lhůtou).
- "negotiate": co přesně po druhé straně chtít (1–2 věty).
Max 6 rizik, nejzávažnější první. Raději 2 přesná než 6 pochybných. "missing": max 4 opravdu důležité chybějící věci.

Vrať POUZE JSON, bez textu okolo a bez markdownu:
{"verdict":"sign|modify|reject","verdictCZ":"Lze podepsat|Doporučuji upravit|Nedoporučuji podepsat","verdictColor":"green|yellow|red","summary":"2–3 věty: typ dokumentu, strany, předmět","docType":"např. Nájemní smlouva","otherParty":"jméno/název druhé strany nebo prázdně","risks":[{"level":"red|yellow","title":"krátký název","quote":"…","description":"…","negotiate":"…"}],"missing":["…"],"recommendation":"co udělat, max 2 věty"}`

export function parseJson(text: string): any {
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) throw new SyntaxError('no json')
  return JSON.parse(m[0])
}
