'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import DTLogo from '@/components/DTLogo'
import styles from './page.module.css'
import { useLanguage } from '@/contexts/LanguageContext'
import { PLANS, priceOf, formatPrice, Currency } from '@/lib/plans'

// what a credit buys: the same numbers the server charges (lib/analysis.ts PRICES)
const COSTS = [
  { icon: '🔎', credits: 0 },
  { icon: '📄', credits: 1 },
  { icon: '✍️', credits: 2 },
  { icon: '✉️', credits: 1 },
  { icon: '💬', credits: 1 },
]

type Content = {
  badge: string; title: string; sub: string; back: string
  valueItems: { icon: string; label: string; alt: string; you: string }[]
  planTags: (string | null)[]; planDescs: string[]; planFeatures: string[][]
  costLabels: string[]; guideTitle: string
  creditLabel: (n: number) => string; perCredit: string
  totalLabel: string; payBtn: (price: string) => string; legal: string
  need: (n: number) => string
  faq: { q: string; a: string }[]
}

const KOUPIT_CONTENT: Record<'cs' | 'en', Content> = {
  cs: {
    badge: '🛡️ Rozbor smluv s AI',
    title: 'Kredity na celé rozbory a opravy smluv',
    sub: 'Verdikt a hlavní riziko máte vždy zdarma. Kredit platíte jen za to, co opravdu použijete.',
    back: 'Zpět',
    valueItems: [
      { icon: '⚖️', label: 'Advokát', alt: 'konzultace od 1 500 Kč', you: 'celý rozbor od 30 Kč' },
      { icon: '✍️', label: 'Oprava', alt: 'přepisovat články sami', you: 'hotové znění k vložení' },
      { icon: '⏱️', label: 'Čas', alt: 'čtení smlouvy 30–60 min', you: 'asi 30 sekund' },
    ],
    planTags: [null, '⭐ Nejčastější volba', '💼 Pro firmy'],
    planDescs: ['Na jednu nebo dvě smlouvy.', 'Na nájem, práci, dodavatele…', 'Pro firmy, realitky a účetní.'],
    planFeatures: [
      ['4 celé rozbory, nebo', '1 rozbor + opravené znění + e-mail', 'Kredity nevyprší'],
      ['12 celých rozborů', 'Opravené znění za 2 kredity', 'E-mail druhé straně za 1 kredit'],
      ['40 kreditů za nejnižší cenu', 'Pro více lidí v týmu na jednom účtu', 'Kredity nevyprší'],
    ],
    costLabels: ['Verdikt, shrnutí a nejzávažnější riziko', 'Celý rozbor: všechna rizika s citací, co chtít, chybějící ustanovení', 'Opravené znění sporných článků (pro Word), vč. celého rozboru', 'E-mail druhé straně s žádostí o úpravy', '10 dalších otázek k jedné smlouvě (první 2 zdarma)'],
    guideTitle: 'Co za kredit dostanete',
    creditLabel: (n) => n === 0 ? 'zdarma' : n === 1 ? '1 kredit' : n < 5 ? `${n} kredity` : `${n} kreditů`,
    perCredit: 'za kredit',
    totalLabel: 'Celkem',
    payBtn: (p) => `Zaplatit ${p}`,
    legal: 'Jednorázová platba přes Stripe · Žádné předplatné · Kredity nevyprší',
    need: (n) => `Na tento krok potřebujete ${n === 1 ? '1 kredit' : `${n} kredity`}. Po zaplacení vás vrátíme zpět k rozboru.`,
    faq: [
      { q: 'Co je zdarma?', a: 'Verdikt, shrnutí smlouvy, nejzávažnější riziko celé a názvy ostatních rizik. Bez účtu 3 rozbory, s účtem 15 měsíčně. Nový účet má navíc 1 celý rozbor.' },
      { q: 'Vyprší kredity?', a: 'Ne. Zůstávají na účtu, dokud je nepoužijete.' },
      { q: 'Co když se odemčení nepovede?', a: 'Kredit se strhne až za hotový výsledek. Když se něco pokazí, vrátíme ho automaticky.' },
      { q: 'Nahradí to advokáta?', a: 'Ne. DocThink je AI pomocník: rychle ukáže, co je ve smlouvě nevýhodné, a připraví úpravy. U důležitých smluv doporučujeme advokáta.' },
      { q: 'Je platba bezpečná?', a: 'Platby zpracovává Stripe. Údaje o kartě neukládáme.' },
    ],
  },
  en: {
    badge: '🛡️ AI contract review',
    title: 'Credits for full reports and contract fixes',
    sub: 'The verdict and the main risk are always free. You pay a credit only for what you actually use.',
    back: 'Back',
    valueItems: [
      { icon: '⚖️', label: 'Lawyer', alt: 'consultation from €60', you: 'full report from €1.20' },
      { icon: '✍️', label: 'Fix', alt: 'rewrite clauses yourself', you: 'ready-to-paste wording' },
      { icon: '⏱️', label: 'Time', alt: 'reading: 30–60 min', you: 'about 30 seconds' },
    ],
    planTags: [null, '⭐ Most popular', '💼 For teams'],
    planDescs: ['For one or two contracts.', 'Rent, work, suppliers…', 'For companies, agents and accountants.'],
    planFeatures: [
      ['4 full reports, or', '1 report + corrected wording + e-mail', 'Credits never expire'],
      ['12 full reports', 'Corrected wording for 2 credits', 'E-mail to the other party for 1 credit'],
      ['40 credits at the best price', 'For a team on one account', 'Credits never expire'],
    ],
    costLabels: ['Verdict, summary and the most serious risk', 'Full report: every risk with a quote, what to ask for, missing clauses', 'Corrected wording of the disputed clauses (for Word), incl. full report', 'E-mail to the other party asking for changes', '10 more questions about one contract (first 2 free)'],
    guideTitle: 'What a credit gets you',
    creditLabel: (n) => n === 0 ? 'free' : `${n} credit${n === 1 ? '' : 's'}`,
    perCredit: 'per credit',
    totalLabel: 'Total',
    payBtn: (p) => `Pay ${p}`,
    legal: 'One-time payment via Stripe · No subscription · Credits never expire',
    need: (n) => `This step needs ${n} credit${n === 1 ? '' : 's'}. After paying you go straight back to your report.`,
    faq: [
      { q: 'What is free?', a: 'The verdict, the summary, the most serious risk in full and the titles of the other risks. 3 analyses without an account, 15 a month with one. A new account also gets 1 full report.' },
      { q: 'Do credits expire?', a: 'No. They stay on your account until you use them.' },
      { q: 'What if an unlock fails?', a: 'A credit is taken only for a finished result. If anything goes wrong, it is returned automatically.' },
      { q: 'Does it replace a lawyer?', a: 'No. DocThink is an AI helper that quickly shows what is unfavourable and drafts fixes. For important contracts we recommend a lawyer.' },
      { q: 'Is payment secure?', a: 'Payments are processed by Stripe. We never store card details.' },
    ],
  },
}

const PLAN_NAMES = ['Start', 'Plus', 'Pro']

export default function KoupitPage() {
  const [selected, setSelected] = useState('plus')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const { lang } = useLanguage()
  const k = lang === 'cs' || lang === 'sk' ? KOUPIT_CONTENT.cs : KOUPIT_CONTENT.en
  const [currency, setCurrency] = useState<Currency>('czk')
  const [need, setNeed] = useState(0)
  const [back, setBack] = useState('')
  useEffect(() => { setCurrency(lang === 'cs' || lang === 'sk' ? 'czk' : 'eur') }, [lang])
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    setNeed(Math.min(2, Number(q.get('need')) || 0)); setBack(q.get('back') ?? '')
  }, [])

  useEffect(() => {
    const els = document.querySelectorAll('[data-anim]')
    const obs = new IntersectionObserver(
      (entries) => entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add(styles.visible)
          obs.unobserve(e.target)
        }
      }),
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    )
    els.forEach(el => {
      el.classList.remove(styles.visible)
      obs.observe(el)
    })
    return () => obs.disconnect()
  }, [lang])

  async function handleBuy() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: selected, currency, back: back || undefined }),
      })
      if (res.status === 401) { router.push(`/sign-in?redirect_url=${encodeURIComponent(window.location.pathname + window.location.search)}`); return }
      const text = await res.text()
      if (!text) throw new Error(lang === 'cs' ? 'Nejste přihlášeni.' : 'Not authenticated.')
      let data: any
      try { data = JSON.parse(text) } catch { throw new Error(lang === 'cs' ? 'Chyba serveru. Zkuste to znovu.' : 'Server error. Please try again.') }
      if (data.error) throw new Error(data.error)
      window.location.href = data.url
    } catch (err: any) {
      setError(err.message || (lang === 'cs' ? 'Platba selhala. Zkuste to znovu.' : 'Payment failed. Please try again.'))
      setLoading(false)
    }
  }

  const plan = PLANS.find(p => p.id === selected)!
  const planIdx = PLANS.findIndex(p => p.id === selected)

  return (
    <div className={styles.wrap}>
      <div className={styles.orb1} />
      <div className={styles.orb2} />
      <nav className={styles.nav}>
        <button className={styles.back} onClick={() => router.back()}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
          {k.back}
        </button>
        <div className={styles.logo}><DTLogo size={24} /> DocThink</div>
        <div style={{ width: 80 }} />
      </nav>

      <div className={styles.content}>

        {/* HEADER */}
        <div className={`${styles.header} ${styles.animate}`} data-anim>
          <div className={styles.headerBadge}>{k.badge}</div>
          <h1 className={styles.title}>{k.title}</h1>
          <p className={styles.sub}>{k.sub}</p>
        </div>

        {need > 0 && <p className={styles.needNote}>{k.need(need)}</p>}

        {/* VALUE BAR */}
        <div className={`${styles.valueBar} ${styles.animate}`} data-anim>
          {k.valueItems.map((v, i) => (
            <div key={i} className={styles.valueItem}>
              <span className={styles.valueIcon}>{v.icon}</span>
              <div className={styles.valueText}>
                <span className={styles.valueLabel}>{v.label}</span>
                <div className={styles.valuePrices}>
                  <span className={styles.valueAlt}>{v.alt}</span>
                  <span className={styles.valueSep}>→</span>
                  <span className={styles.valueYou}>{v.you}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* PLANS */}
        <div className={`${styles.plans} ${styles.animate}`} data-anim>
          {PLANS.map((p, i) => (
            <button
              key={p.id}
              className={`${styles.plan} ${selected === p.id ? styles.planActive : ''} ${i === 1 ? styles.planFeatured : ''}`}
              onClick={() => setSelected(p.id)}
            >
              {k.planTags[i] && (
                <div className={`${styles.planTag} ${i === 2 ? styles.planTagGreen : ''}`}>
                  {k.planTags[i]}
                </div>
              )}
              <div className={styles.planName}>{PLAN_NAMES[i]}</div>
              <div className={styles.planPriceRow}>
                <span className={styles.planAmount}>{formatPrice(priceOf(p, currency), currency)}</span>
              </div>
              <div className={styles.planCreditsRow}>
                <span className={styles.planCredits}>{k.creditLabel(p.credits)}</span>
                <span className={styles.planPerCredit}>{formatPrice(Math.round(priceOf(p, currency) / p.credits * 10) / 10, currency)} {k.perCredit}</span>
              </div>
              <p className={styles.planDesc}>{k.planDescs[i]}</p>
              <ul className={styles.planFeatures}>
                {k.planFeatures[i].map((f, j) => (
                  <li key={j} className={styles.planFeatureItem}>{f}</li>
                ))}
              </ul>
            </button>
          ))}
        </div>

        {/* CHECKOUT SUMMARY */}
        <div className={`${styles.summary} ${styles.animate}`} data-anim>
          <div className={styles.summaryHeader}>
            <span className={styles.summaryPlanName}>{PLAN_NAMES[planIdx]}</span>
            <span className={styles.summaryCredits}>{k.creditLabel(plan.credits)}</span>
          </div>
          <div className={styles.summaryBody}>
            <div className={styles.summaryRow}>
              <span className={styles.summaryTotal}>{k.totalLabel}</span>
              <span className={styles.summaryTotalVal}>{formatPrice(priceOf(plan, currency), currency)}</span>
            </div>
            <div className={styles.currencyRow}>
              {(['czk', 'eur'] as Currency[]).map(c => (
                <button key={c} className={`${styles.currencyBtn} ${c === currency ? styles.currencyOn : ''}`} onClick={() => setCurrency(c)}>{c === 'czk' ? 'Kč' : '€'}</button>
              ))}
            </div>
          </div>

          {error && <p className={styles.errorMsg}>{error}</p>}

          <button className={styles.buyBtn} onClick={handleBuy} disabled={loading}>
            {loading ? (
              <span className={styles.dots}><span /><span /><span /></span>
            ) : (
              <>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
                </svg>
                {k.payBtn(formatPrice(priceOf(plan, currency), currency))}
              </>
            )}
          </button>
          <p className={styles.legal}>{k.legal}</p>
        </div>

        {/* CREDIT COSTS TABLE */}
        <div className={`${styles.creditGuide} ${styles.animate}`} data-anim>
          <div className={styles.creditGuideTitle}>{k.guideTitle}</div>
          <div className={styles.creditGuideGrid}>
            {COSTS.map((c, i) => (
              <div key={i} className={styles.creditGuideRow}>
                <span className={styles.creditGuideIcon}>{c.icon}</span>
                <span className={styles.creditGuideLabel}>{k.costLabels[i]}</span>
                <span className={styles.creditGuideCost}>{k.creditLabel(c.credits)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div className={`${styles.faq} ${styles.animate}`} data-anim>
          {k.faq.map((item, i) => (
            <div key={i} className={styles.faqItem}>
              <div className={styles.faqQ}>{item.q}</div>
              <div className={styles.faqA}>{item.a}</div>
            </div>
          ))}
        </div>

      </div>
    </div>
  )
}
