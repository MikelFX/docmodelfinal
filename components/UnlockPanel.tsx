'use client'
// "Co s tím dál": the paid outputs of one analysis. Every price is on the button, nothing is charged without a tap.
import { useState } from 'react'
import styles from './UnlockPanel.module.css'

export type UnlockWhat = 'report' | 'fix' | 'email'
export interface FixOut { changes: { title: string; original: string; proposed: string; why: string }[]; note: string }
export interface EmailOut { subject: string; body: string }

const PRICE: Record<UnlockWhat, number> = { report: 1, fix: 2, email: 1 }

const CS = {
  kr: (n: number) => `${n} ${n === 1 ? 'kredit' : n > 1 && n < 5 ? 'kredity' : 'kreditů'}`,
  head: 'Co s tím dál', hint: 'Rozbor máte uložený. Po přihlášení dostanete 1 kredit zdarma, tedy jeden celý rozbor.',
  reportT: 'Celý rozbor', reportD: (r: number, m: number) => `Všechna rizika (${r}) s doslovnou citací z vaší smlouvy, co přesně chtít po druhé straně${m ? `, ${m} chybějící ustanovení` : ''} a doporučení.`,
  fixT: 'Opravené znění', fixD: 'Nové znění každého sporného článku, které jde rovnou vložit do smlouvy. Ke stažení pro Word. Obsahuje i celý rozbor.',
  emailT: 'E-mail druhé straně', emailD: 'Hotový zdvořilý e-mail s žádostí o úpravy, bod po bodu. Stačí doplnit jméno a odeslat.',
  busy: 'Připravuji…', signIn: 'Přihlásit a odemknout', unlock: 'Odemknout', have: (c: string) => `Máte ${c}.`,
  copy: 'Kopírovat', copied: 'Zkopírováno', word: 'Stáhnout pro Word', mail: 'Otevřít v e-mailu', subject: 'Předmět',
  was: 'Původně', now: 'Nově', why: 'Proč', docTitle: 'Navržené úpravy smlouvy',
  docNote: 'Návrh vytvořila AI (DocThink). Nejde o právní radu; u důležitých smluv doporučujeme advokáta.',
  lockedRisk: 'Citace z vaší smlouvy, dopad a co po druhé straně chtít · v celém rozboru',
  legal: 'DocThink je AI pomocník, ne advokát. U důležitých smluv doporučujeme právní kontrolu.',
  chatHint: 'Zeptejte se na cokoli k této smlouvě. První 2 otázky zdarma.',
  chatPack: 'Dalších 10 otázek k této smlouvě · 1 kredit', ask: 'Co chtít',
  offerFree: 'Zdarma:', offerFreeText: 'verdikt, shrnutí a nejzávažnější riziko.',
  offerPaid: 'Za kredit:', offerPaidText: 'celý rozbor s citacemi, opravené znění smlouvy a e-mail druhé straně.',
  offerSample: 'Podívat se na ukázku výsledku',
  demoBanner: 'Ukázka na vymyšlené nájemní smlouvě. Takhle vypadá celý rozbor, opravené znění i e-mail.', demoTry: 'Zkusit vlastní',
}
const EN: typeof CS = {
  kr: (n: number) => `${n} credit${n === 1 ? '' : 's'}`,
  head: 'What next', hint: 'Your analysis is saved. Sign in and get 1 free credit, that is one full report.',
  reportT: 'Full report', reportD: (r, m) => `Every risk (${r}) with a verbatim quote from your contract, exactly what to ask the other party for${m ? `, ${m} missing clauses` : ''} and a recommendation.`,
  fixT: 'Corrected wording', fixD: 'New wording for each disputed clause, ready to paste into the contract. Download for Word. Includes the full report.',
  emailT: 'E-mail to the other party', emailD: 'A polite e-mail asking for the changes, point by point. Add your name and send.',
  busy: 'Preparing…', signIn: 'Sign in to unlock', unlock: 'Unlock', have: (c) => `You have ${c}.`,
  copy: 'Copy', copied: 'Copied', word: 'Download for Word', mail: 'Open in e-mail', subject: 'Subject',
  was: 'Before', now: 'New', why: 'Why', docTitle: 'Proposed contract changes',
  docNote: 'Drafted by AI (DocThink). Not legal advice; for important contracts we recommend a lawyer.',
  lockedRisk: 'Quote from your contract, impact and what to ask for · in the full report',
  legal: 'DocThink is an AI helper, not a lawyer. For important contracts we recommend a legal review.',
  chatHint: 'Ask anything about this contract. The first 2 questions are free.',
  chatPack: '10 more questions about this contract · 1 credit', ask: 'Ask for',
  offerFree: 'Free:', offerFreeText: 'the verdict, a summary and the most serious risk.',
  offerPaid: 'For a credit:', offerPaidText: 'the full report with quotes, corrected wording and an e-mail to the other party.',
  offerSample: 'See an example result',
  demoBanner: 'Example on an invented tenancy agreement. This is what the full report, the corrected wording and the e-mail look like.', demoTry: 'Try your own',
}
export const unlockText = (lang: string) => (lang === 'cs' || lang === 'sk' ? CS : EN)

interface Props {
  lang: string
  demo?: boolean
  locked: boolean
  lockedRisks: number
  missingCount: number
  signedIn: boolean
  credits: number | null
  fix: FixOut | null
  email: EmailOut | null
  busy: UnlockWhat | null
  error: string
  onUnlock: (w: UnlockWhat) => void
}

function download(name: string, html: string) {
  // Word opens an HTML document saved as .doc; no library needed
  const blob = new Blob([`<html><head><meta charset="utf-8"></head><body style="font-family:Calibri,Arial,sans-serif;font-size:11pt">${html}</body></html>`], { type: 'application/msword' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

export default function UnlockPanel(p: Props) {
  const t = unlockText(p.lang)
  const kr = t.kr
  const [copied, setCopied] = useState('')
  const copy = async (k: string, text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {})
    setCopied(k); setTimeout(() => setCopied(''), 1800)
  }
  const fixText = p.fix ? p.fix.changes.map((c, i) => `${i + 1}. ${c.title}\n${c.original ? `${t.was}: ${c.original}\n` : ''}${t.now}: ${c.proposed}\n${t.why}: ${c.why}`).join('\n\n') : ''

  const items: { w: UnlockWhat; title: string; text: string; done: boolean }[] = [
    { w: 'report', title: t.reportT, done: !p.locked, text: t.reportD(p.lockedRisks + 1, p.missingCount) },
    { w: 'fix', title: t.fixT, done: !!p.fix, text: t.fixD },
    { w: 'email', title: t.emailT, done: !!p.email, text: t.emailD },
  ]

  return (
    <div className={styles.wrap}>
      <p className={styles.head}>{t.head}</p>
      {!p.signedIn && !p.demo && <p className={styles.hint}>{t.hint}</p>}
      {p.error && <p className={styles.err}>{p.error}</p>}
      <div className={styles.list}>
        {items.filter(i => !i.done).map(i => (
          <div key={i.w} className={styles.item}>
            <div className={styles.itemText}>
              <p className={styles.itemTitle}>{i.title}</p>
              <p className={styles.itemDesc}>{i.text}</p>
            </div>
            <button className={i.w === 'report' && p.locked ? styles.btnMain : styles.btn} disabled={!!p.busy} onClick={() => p.onUnlock(i.w)}>
              {p.busy === i.w ? t.busy : !p.signedIn ? t.signIn : `${t.unlock} · ${kr(PRICE[i.w])}`}
            </button>
          </div>
        ))}
      </div>
      {p.signedIn && !p.demo && p.credits !== null && <p className={styles.balance}>{t.have(kr(p.credits))}</p>}

      {p.fix && (
        <div className={styles.out}>
          <p className={styles.outTitle}>{t.fixT}</p>
          {p.fix.changes.map((c, i) => (
            <div key={i} className={styles.change}>
              <p className={styles.changeTitle}>{c.title}</p>
              {c.original && <p className={styles.orig}>{c.original}</p>}
              <p className={styles.prop}>{c.proposed}</p>
              <p className={styles.why}>{c.why}</p>
            </div>
          ))}
          {p.fix.note && <p className={styles.note}>{p.fix.note}</p>}
          <div className={styles.row}>
            <button className={styles.btn} onClick={() => copy('fix', fixText)}>{copied === 'fix' ? t.copied : t.copy}</button>
            <button className={styles.btn} onClick={() => download('docthink-upravy.doc',
              `<h2>${t.docTitle}</h2>${p.fix!.changes.map((c, i) => `<h3>${i + 1}. ${esc(c.title)}</h3>${c.original ? `<p style="color:#777"><s>${esc(c.original)}</s></p>` : ''}<p><b>${esc(c.proposed)}</b></p><p style="color:#555"><i>${esc(c.why)}</i></p>`).join('')}${p.fix!.note ? `<p>${esc(p.fix!.note)}</p>` : ''}<p style="color:#999;font-size:9pt">${t.docNote}</p>`)}>{t.word}</button>
          </div>
        </div>
      )}

      {p.email && (
        <div className={styles.out}>
          <p className={styles.outTitle}>{t.emailT}</p>
          <p className={styles.subject}>{t.subject}: {p.email.subject}</p>
          <pre className={styles.mail}>{p.email.body}</pre>
          <div className={styles.row}>
            <button className={styles.btn} onClick={() => copy('email', `${p.email!.subject}\n\n${p.email!.body}`)}>{copied === 'email' ? t.copied : t.copy}</button>
            <a className={styles.btn} href={`mailto:?subject=${encodeURIComponent(p.email.subject)}&body=${encodeURIComponent(p.email.body)}`}>{t.mail}</a>
          </div>
        </div>
      )}
    </div>
  )
}
