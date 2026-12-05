// The example result on the home screen: what a real report, the corrected wording and the e-mail look like.
// Invented contract and parties.
export function sampleResult(lang: string) {
  const cs = lang === 'cs' || lang === 'sk'
  const risks = cs ? [
    { level: 'red' as const, title: 'Smluvní pokuta 0,5 % denně', quote: 'Čl. 7.2 Za každý den prodlení s úhradou nájemného uhradí nájemce smluvní pokutu ve výši 0,5 % z dlužné částky.', description: 'Při dluhu 18 000 Kč je to 90 Kč denně, za měsíc přes 2 700 Kč. Obvyklá výše je 0,05 % denně.', negotiate: 'Snížit na 0,05 % denně a omezit pokutu nejvýše na výši dluhu.' },
    { level: 'red' as const, title: 'Prodloužení bez možnosti výpovědi', quote: 'Čl. 3.2 Nevypoví-li žádná ze stran smlouvu nejpozději 6 měsíců před uplynutím doby nájmu, prodlužuje se o další 2 roky.', description: 'Když lhůtu propásnete, jste vázaní další 2 roky. Šestiměsíční lhůta je u bytu neobvykle dlouhá.', negotiate: 'Prodloužení jen o 1 rok a výpovědní lhůtu 3 měsíce kdykoli.' },
    { level: 'yellow' as const, title: 'Kauce se vrací až do 90 dnů', quote: 'Čl. 5.4 Pronajímatel vrátí jistotu do 90 dnů od skončení nájmu.', description: 'Zákon počítá s vrácením při skončení nájmu; 90 dní je pro vás zbytečně dlouho.', negotiate: 'Vrácení do 30 dnů po předání bytu podle předávacího protokolu.' },
  ] : [
    { level: 'red' as const, title: 'Late fee of 0.5% per day', quote: 'Art. 7.2 For each day of delay in paying the rent, the tenant shall pay a contractual penalty of 0.5% of the amount due.', description: 'On a €750 debt that is €3.75 a day, over €110 a month. The usual rate is 0.05% a day.', negotiate: 'Lower it to 0.05% a day and cap it at the amount owed.' },
    { level: 'red' as const, title: 'Renewal without a way out', quote: 'Art. 3.2 Unless either party terminates the agreement at least 6 months before the end of the term, it is extended by a further 2 years.', description: 'Miss the deadline and you are bound for 2 more years. A 6-month notice period is unusually long for a flat.', negotiate: 'Renewal for 1 year only and 3 months’ notice at any time.' },
    { level: 'yellow' as const, title: 'Deposit returned only within 90 days', quote: 'Art. 5.4 The landlord shall return the deposit within 90 days of the end of the tenancy.', description: '90 days is needlessly long for you.', negotiate: 'Return within 30 days of handing over the flat per the handover record.' },
  ]
  const analysis = {
    id: 'demo', locked: false,
    verdict: 'modify' as const, verdictColor: 'yellow' as const,
    verdictCZ: cs ? 'Doporučuji upravit' : 'Changes recommended',
    summary: cs ? 'Nájemní smlouva na byt 2+kk mezi pronajímatelem (Bytový servis Delta) a nájemcem, na 1 rok od 1. 3. Nájemné 18 000 Kč měsíčně.' : 'Tenancy agreement for a two-room flat between a landlord (Delta Housing) and a tenant, for 1 year from 1 March. Rent €750 a month.',
    docType: cs ? 'Nájemní smlouva' : 'Tenancy agreement',
    risks, riskCount: risks.length, missingCount: 2,
    missing: cs ? ['Předávací protokol se stavem bytu', 'Pravidla pro zvyšování nájemného'] : ['Handover record of the flat’s condition', 'Rules for rent increases'],
    recommendation: cs ? 'Smlouvu nepodepisujte, dokud nebudou upraveny čl. 3.2 a 7.2. Ostatní je obvyklé.' : 'Do not sign until Art. 3.2 and 7.2 are changed. The rest is standard.',
  }
  const fix = {
    changes: cs ? [
      { title: 'Smluvní pokuta (čl. 7.2)', original: risks[0].quote.replace(/^Čl\. 7\.2 /, ''), proposed: 'Za každý den prodlení s úhradou nájemného uhradí nájemce smluvní pokutu ve výši 0,05 % z dlužné částky, nejvýše však do výše dlužné částky.', why: 'Obvyklá výše, chrání před nepřiměřenou sankcí.' },
      { title: 'Prodloužení nájmu (čl. 3.2)', original: risks[1].quote.replace(/^Čl\. 3\.2 /, ''), proposed: 'Nevypoví-li žádná ze stran smlouvu nejpozději 1 měsíc před uplynutím doby nájmu, prodlužuje se o 1 rok. Nájemce může smlouvu vypovědět kdykoli s výpovědní lhůtou 3 měsíce.', why: 'Nezůstanete vázaní na roky dopředu.' },
    ] : [
      { title: 'Late fee (Art. 7.2)', original: risks[0].quote.replace(/^Art\. 7\.2 /, ''), proposed: 'For each day of delay in paying the rent, the tenant shall pay a contractual penalty of 0.05% of the amount due, not exceeding the amount due.', why: 'A usual rate that protects you from a disproportionate penalty.' },
      { title: 'Renewal (Art. 3.2)', original: risks[1].quote.replace(/^Art\. 3\.2 /, ''), proposed: 'Unless either party terminates the agreement at least 1 month before the end of the term, it is extended by 1 year. The tenant may terminate at any time with 3 months’ notice.', why: 'You are not tied in for years.' },
    ],
    note: cs ? 'Pošlete úpravy pronajímateli jako návrh před podpisem, ne až v dodatku.' : 'Send the changes to the landlord before signing, not as a later amendment.',
  }
  const email = cs ? {
    subject: 'Nájemní smlouva: návrh dvou úprav před podpisem',
    body: 'Dobrý den,\n\nděkuji za zaslání nájemní smlouvy. Byt se mi líbí a smlouvu rád podepíšu, jen bych prosil o dvě úpravy:\n\n1. Čl. 7.2: smluvní pokutu snížit na 0,05 % denně, nejvýše do výše dlužné částky.\n2. Čl. 3.2: prodloužení o 1 rok a možnost výpovědi s tříměsíční lhůtou.\n\nDále navrhuji vrátit kauci do 30 dnů po předání bytu (čl. 5.4).\n\nDěkuji a s pozdravem\n[Vaše jméno]',
  } : {
    subject: 'Tenancy agreement: two changes before signing',
    body: 'Hello,\n\nThank you for sending the tenancy agreement. I like the flat and I am happy to sign, I would just ask for two changes:\n\n1. Art. 7.2: lower the late fee to 0.05% a day, capped at the amount due.\n2. Art. 3.2: renewal for 1 year and the option to terminate with 3 months’ notice.\n\nI would also suggest returning the deposit within 30 days of handover (Art. 5.4).\n\nKind regards\n[Your name]',
  }
  return { analysis, fix, email }
}
