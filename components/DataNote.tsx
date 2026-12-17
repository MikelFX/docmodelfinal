'use client'
// What happens to the contract's data, shown under every result (owner 2026-12-17), with a button that
// deletes the analysis from the server at once. Same facts as the label on assetradigital.agency/docthink
// (quante: content/assetra/data-labels.ts) — change both together.
import { useState } from 'react'
import styles from './DataNote.module.css'

const CS = {
  head: 'Vaše data',
  rows: [
    ['Smlouva', 'Samotný dokument neukládáme. Pošleme ho AI (Claude od Anthropicu) a po rozboru zahodíme.'],
    ['Rozbor', 'Výsledek včetně citací držíme na serveru 30 dní, pak se smaže sám. Odkaz pro sdílení platí 7 dní.'],
    ['Kdo ho vidí', 'Jen váš účet, nebo kdo má odkaz na tento rozbor. Historie je jen ve vašem prohlížeči.'],
  ] as [string, string][],
  del: 'Smazat ze serveru', confirm: 'Opravdu smazat? Rozbor pak už neotevřete ani neodemknete.',
  yes: 'Ano, smazat', no: 'Zpět', busy: 'Mažu…',
  done: 'Smazáno ze serveru. Historie v tomto prohlížeči zůstala.', fail: 'Smazání se nepovedlo. Zkuste to znovu.',
  more: 'Ochrana osobních údajů',
}
const EN: typeof CS = {
  head: 'Your data',
  rows: [
    ['Contract', 'We do not store the document itself. It goes to the AI (Claude by Anthropic) and is discarded after the analysis.'],
    ['Analysis', 'The result, quotes included, stays on the server for 30 days and then deletes itself. A share link is valid for 7 days.'],
    ['Who sees it', 'Only your account, or whoever has the link to this analysis. Your history stays only in your browser.'],
  ],
  del: 'Delete from server', confirm: 'Delete it? You will not be able to open or unlock this analysis again.',
  yes: 'Yes, delete', no: 'Back', busy: 'Deleting…',
  done: 'Deleted from the server. The history in this browser stays.', fail: 'Could not delete. Please try again.',
  more: 'Privacy policy',
}
export const dataNoteText = (lang: string) => (lang === 'cs' || lang === 'sk' ? CS : EN)

export default function DataNote({ lang, id, shareId, onDeleted }: { lang: string; id: string | null; shareId: string | null; onDeleted: () => void }) {
  const t = dataNoteText(lang)
  const [step, setStep] = useState<'idle' | 'ask' | 'busy' | 'done' | 'fail'>('idle')
  const remove = async () => {
    if (!id) return
    setStep('busy')
    try {
      const q = new URLSearchParams({ id })
      if (shareId) q.set('share', shareId)
      const res = await fetch(`/api/docguard/unlock?${q}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(String(res.status))
      setStep('done'); onDeleted()
    } catch { setStep('fail') }
  }
  return (
    <section className={styles.wrap} aria-label={t.head}>
      <p className={styles.head}>{t.head}</p>
      <dl className={styles.rows}>
        {t.rows.map(([k, v]) => (
          <div key={k} className={styles.row}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {step === 'done' ? <p className={styles.done}>{t.done}</p> : id && (
        <div className={styles.actions}>
          {step === 'ask' || step === 'busy' ? (
            <>
              <p className={styles.confirm}>{t.confirm}</p>
              <div className={styles.btns}>
                <button className={styles.danger} onClick={remove} disabled={step === 'busy'}>{step === 'busy' ? t.busy : t.yes}</button>
                <button className={styles.btn} onClick={() => setStep('idle')} disabled={step === 'busy'}>{t.no}</button>
              </div>
            </>
          ) : (
            <div className={styles.btns}>
              <button className={styles.btn} onClick={() => setStep('ask')}>{t.del}</button>
              <a className={styles.link} href="/privacy">{t.more}</a>
            </div>
          )}
          {step === 'fail' && <p className={styles.fail}>{t.fail}</p>}
        </div>
      )}
    </section>
  )
}
