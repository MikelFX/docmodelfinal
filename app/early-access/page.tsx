'use client'

import { useState } from 'react'
import Link from 'next/link'
import styles from './page.module.css'
import { useLanguage } from '@/contexts/LanguageContext'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import DTLogo from '@/components/DTLogo'
import type { LangKey } from '@/lib/i18n'

type Content = {
  badge: string
  title: string
  titleHighlight: string
  sub: string
  features: { icon: string; title: string; desc: string }[]
  ctaTitle: string
  ctaSub: string
  placeholder: string
  btnLabel: string
  successTitle: string
  successSub: string
  trust: string[]
  footer: string
  backToWeb: string
  invalidEmail: string
  errorMsg: string
}

const CONTENT: Partial<Record<LangKey, Content>> & { en: Content } = {
  cs: {
    badge: '📱 Přichází na Google Play',
    title: 'Dokumenty a smlouvy',
    titleHighlight: 'pod kontrolou',
    sub: 'DocThink analyzuje smlouvy, PDF a dokumenty za vteřiny. AI odhalí rizika, klíčové klauzule a navrhne doporučení — v 24 jazycích EU.',
    features: [
      { icon: '🛡️', title: 'Ochrana před riziky', desc: 'AI detekuje nebezpečné klauzule a red flagy ještě před podpisem.' },
      { icon: '⚡', title: '10× rychleji', desc: 'Analýza smlouvy za vteřiny místo hodin strávených čtením.' },
      { icon: '🌍', title: '24 EU jazyků', desc: 'Plná podpora češtiny a všech jazyků Evropské unie.' },
    ],
    ctaTitle: 'Získejte přednostní přístup',
    ctaSub: 'Buďte mezi prvními při spuštění mobilní aplikace na Google Play.',
    placeholder: 'váš@email.cz',
    btnLabel: 'Chci přístup',
    successTitle: 'Jste na listině! 🎉',
    successSub: 'Dáme vám vědět jako prvním, jakmile bude aplikace dostupná na Play Store.',
    trust: ['Bez spamu', 'GDPR', 'Zrušení kdykoli'],
    footer: '© 2025 DocThink · Pro freelancery v EU',
    backToWeb: '← Zpět na web',
    invalidEmail: 'Zadejte platný email.',
    errorMsg: 'Něco se pokazilo. Zkuste to znovu.',
  },
  en: {
    badge: '📱 Coming to Google Play',
    title: 'Documents & contracts',
    titleHighlight: 'under control',
    sub: 'DocThink analyzes contracts, PDFs, and documents in seconds. AI detects risks, extracts key clauses, and gives recommendations — in 24 EU languages.',
    features: [
      { icon: '🛡️', title: 'Risk protection', desc: 'AI detects dangerous clauses and red flags before you sign.' },
      { icon: '⚡', title: '10× faster', desc: 'Document analysis in seconds, not hours of reading.' },
      { icon: '🌍', title: '24 EU languages', desc: 'Full support for all European Union languages.' },
    ],
    ctaTitle: 'Get Early Access',
    ctaSub: 'Be among the first to know when the mobile app launches on Google Play.',
    placeholder: 'your@email.com',
    btnLabel: 'Get Access',
    successTitle: "You're on the list! 🎉",
    successSub: "We'll notify you first when the app is available on Play Store.",
    trust: ['No spam', 'GDPR compliant', 'Unsubscribe anytime'],
    footer: '© 2025 DocThink · For freelancers across the EU',
    backToWeb: '← Back to website',
    invalidEmail: 'Please enter a valid email.',
    errorMsg: 'Something went wrong. Please try again.',
  },
  de: {
    badge: '📱 Kommt auf Google Play',
    title: 'Dokumente & Verträge',
    titleHighlight: 'im Griff',
    sub: 'DocThink analysiert Verträge, PDFs und Dokumente in Sekunden. KI erkennt Risiken, extrahiert Klauseln und gibt Empfehlungen — in 24 EU-Sprachen.',
    features: [
      { icon: '🛡️', title: 'Risikoschutz', desc: 'KI erkennt gefährliche Klauseln vor der Unterzeichnung.' },
      { icon: '⚡', title: '10× schneller', desc: 'Dokumentenanalyse in Sekunden, nicht Stunden.' },
      { icon: '🌍', title: '24 EU-Sprachen', desc: 'Vollständige Unterstützung aller EU-Sprachen.' },
    ],
    ctaTitle: 'Frühen Zugang sichern',
    ctaSub: 'Seien Sie einer der Ersten, wenn die App auf Google Play erscheint.',
    placeholder: 'ihre@email.de',
    btnLabel: 'Zugang sichern',
    successTitle: 'Sie stehen auf der Liste! 🎉',
    successSub: 'Wir benachrichtigen Sie als Erste, wenn die App verfügbar ist.',
    trust: ['Kein Spam', 'DSGVO-konform', 'Jederzeit abmelden'],
    footer: '© 2025 DocThink · Für Freelancer in der EU',
    backToWeb: '← Zurück zur Website',
    invalidEmail: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.',
    errorMsg: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.',
  },
  sk: {
    badge: '📱 Prichádza na Google Play',
    title: 'Dokumenty a zmluvy',
    titleHighlight: 'pod kontrolou',
    sub: 'DocThink analyzuje zmluvy, PDF a dokumenty za sekundy. AI odhalí riziká, extrahuje klauzuly a navrhne odporúčania — v 24 jazykoch EÚ.',
    features: [
      { icon: '🛡️', title: 'Ochrana pred rizikami', desc: 'AI detekuje nebezpečné klauzuly pred podpisom.' },
      { icon: '⚡', title: '10× rýchlejšie', desc: 'Analýza zmluvy za sekundy, nie hodiny.' },
      { icon: '🌍', title: '24 jazykov EÚ', desc: 'Plná podpora slovenčiny a všetkých jazykov EÚ.' },
    ],
    ctaTitle: 'Získajte prednostný prístup',
    ctaSub: 'Buďte medzi prvými pri spustení mobilnej aplikácie na Google Play.',
    placeholder: 'váš@email.sk',
    btnLabel: 'Chcem prístup',
    successTitle: 'Ste na zozname! 🎉',
    successSub: 'Dáme vám vedieť ako prvým, keď bude aplikácia dostupná na Play Store.',
    trust: ['Bez spamu', 'GDPR', 'Zrušenie kedykoľvek'],
    footer: '© 2025 DocThink · Pre freelancerov v EÚ',
    backToWeb: '← Späť na web',
    invalidEmail: 'Zadajte platný email.',
    errorMsg: 'Niečo sa pokazilo. Skúste to znovu.',
  },
  fr: {
    badge: '📱 Arrive sur Google Play',
    title: 'Documents & contrats',
    titleHighlight: 'maîtrisés',
    sub: "DocThink analyse les contrats, PDF et documents en quelques secondes. L'IA détecte les risques, extrait les clauses et donne des recommandations — en 24 langues de l'UE.",
    features: [
      { icon: '🛡️', title: 'Protection contre les risques', desc: "L'IA détecte les clauses dangereuses avant la signature." },
      { icon: '⚡', title: '10× plus rapide', desc: 'Analyse en secondes, pas en heures.' },
      { icon: '🌍', title: "24 langues de l'UE", desc: "Support complet de toutes les langues de l'UE." },
    ],
    ctaTitle: 'Accès anticipé',
    ctaSub: "Inscrivez-vous et soyez parmi les premiers lors du lancement sur Google Play.",
    placeholder: 'votre@email.fr',
    btnLabel: "Obtenir l'accès",
    successTitle: 'Vous êtes sur la liste ! 🎉',
    successSub: "Nous vous informerons en premier lorsque l'application sera disponible.",
    trust: ['Sans spam', 'Conforme RGPD', 'Désabonnement à tout moment'],
    footer: "© 2025 DocThink · Pour les freelances dans l'UE",
    backToWeb: '← Retour au site',
    invalidEmail: 'Veuillez saisir une adresse e-mail valide.',
    errorMsg: 'Quelque chose a mal tourné. Veuillez réessayer.',
  },
  es: {
    badge: '📱 Llegando a Google Play',
    title: 'Documentos y contratos',
    titleHighlight: 'bajo control',
    sub: 'DocThink analiza contratos, PDFs y documentos en segundos. La IA detecta riesgos, extrae cláusulas y da recomendaciones — en 24 idiomas de la UE.',
    features: [
      { icon: '🛡️', title: 'Protección de riesgos', desc: 'La IA detecta cláusulas peligrosas antes de firmar.' },
      { icon: '⚡', title: '10× más rápido', desc: 'Análisis en segundos, no horas.' },
      { icon: '🌍', title: '24 idiomas de la UE', desc: 'Soporte completo para todos los idiomas de la UE.' },
    ],
    ctaTitle: 'Acceso anticipado',
    ctaSub: 'Regístrese y sea de los primeros cuando la app se lance en Google Play.',
    placeholder: 'su@email.es',
    btnLabel: 'Obtener acceso',
    successTitle: '¡Estás en la lista! 🎉',
    successSub: 'Le notificaremos primero cuando la aplicación esté disponible.',
    trust: ['Sin spam', 'Cumple RGPD', 'Cancelar en cualquier momento'],
    footer: '© 2025 DocThink · Para freelancers en la UE',
    backToWeb: '← Volver al sitio',
    invalidEmail: 'Introduzca un email válido.',
    errorMsg: 'Algo salió mal. Por favor, inténtelo de nuevo.',
  },
  it: {
    badge: '📱 In arrivo su Google Play',
    title: 'Documenti e contratti',
    titleHighlight: 'sotto controllo',
    sub: "DocThink analizza contratti, PDF e documenti in pochi secondi. L'IA rileva rischi, estrae clausole e fornisce raccomandazioni — in 24 lingue dell'UE.",
    features: [
      { icon: '🛡️', title: 'Protezione dai rischi', desc: "L'IA rileva clausole pericolose prima della firma." },
      { icon: '⚡', title: '10× più veloce', desc: 'Analisi in secondi, non ore.' },
      { icon: '🌍', title: "24 lingue dell'UE", desc: "Supporto completo per tutte le lingue dell'UE." },
    ],
    ctaTitle: 'Accesso anticipato',
    ctaSub: "Registra la tua email e sii tra i primi al lancio dell'app su Google Play.",
    placeholder: 'tua@email.it',
    btnLabel: 'Ottieni accesso',
    successTitle: 'Sei nella lista! 🎉',
    successSub: "Ti avviseremo per primi quando l'app sarà disponibile.",
    trust: ['Senza spam', 'Conforme GDPR', 'Cancellazione in qualsiasi momento'],
    footer: "© 2025 DocThink · Per freelancer nell'UE",
    backToWeb: '← Torna al sito',
    invalidEmail: "Inserisci un'email valida.",
    errorMsg: 'Qualcosa è andato storto. Riprova.',
  },
  pl: {
    badge: '📱 Wkrótce na Google Play',
    title: 'Dokumenty i umowy',
    titleHighlight: 'pod kontrolą',
    sub: 'DocThink analizuje umowy, PDF i dokumenty w kilka sekund. AI wykrywa ryzyka, wyodrębnia klauzule i daje rekomendacje — w 24 językach UE.',
    features: [
      { icon: '🛡️', title: 'Ochrona przed ryzykiem', desc: 'AI wykrywa niebezpieczne klauzule przed podpisaniem.' },
      { icon: '⚡', title: '10× szybciej', desc: 'Analiza w sekundy, nie godziny.' },
      { icon: '🌍', title: '24 języki UE', desc: 'Pełna obsługa wszystkich języków Unii Europejskiej.' },
    ],
    ctaTitle: 'Wczesny dostęp',
    ctaSub: 'Zarejestruj się i bądź pierwszym, gdy aplikacja pojawi się na Google Play.',
    placeholder: 'twój@email.pl',
    btnLabel: 'Uzyskaj dostęp',
    successTitle: 'Jesteś na liście! 🎉',
    successSub: 'Powiadomimy Cię jako pierwszego, gdy aplikacja będzie dostępna.',
    trust: ['Bez spamu', 'Zgodność z RODO', 'Rezygnacja w dowolnym momencie'],
    footer: '© 2025 DocThink · Dla freelancerów w UE',
    backToWeb: '← Wróć do strony',
    invalidEmail: 'Podaj prawidłowy adres email.',
    errorMsg: 'Coś poszło nie tak. Spróbuj ponownie.',
  },
  nl: {
    badge: '📱 Binnenkort op Google Play',
    title: 'Documenten & contracten',
    titleHighlight: 'onder controle',
    sub: "DocThink analyseert contracten, PDF's en documenten in seconden. AI detecteert risico's, extraheert clausules en geeft aanbevelingen — in 24 EU-talen.",
    features: [
      { icon: '🛡️', title: 'Risicobescherming', desc: 'AI detecteert gevaarlijke clausules vóór ondertekening.' },
      { icon: '⚡', title: '10× sneller', desc: 'Documentanalyse in seconden, niet uren.' },
      { icon: '🌍', title: '24 EU-talen', desc: 'Volledige ondersteuning voor alle EU-talen.' },
    ],
    ctaTitle: 'Vroege toegang',
    ctaSub: 'Registreer uw e-mail en wees een van de eersten bij de lancering op Google Play.',
    placeholder: 'uw@email.nl',
    btnLabel: 'Krijg toegang',
    successTitle: 'U staat op de lijst! 🎉',
    successSub: 'We informeren u als eerste wanneer de app beschikbaar is.',
    trust: ['Geen spam', 'AVG-conform', 'Altijd opzegbaar'],
    footer: '© 2025 DocThink · Voor freelancers in de EU',
    backToWeb: '← Terug naar site',
    invalidEmail: 'Voer een geldig e-mailadres in.',
    errorMsg: 'Er is iets misgegaan. Probeer het opnieuw.',
  },
  pt: {
    badge: '📱 Em breve no Google Play',
    title: 'Documentos e contratos',
    titleHighlight: 'sob controlo',
    sub: 'DocThink analisa contratos, PDFs e documentos em segundos. A IA deteta riscos, extrai cláusulas e dá recomendações — em 24 idiomas da UE.',
    features: [
      { icon: '🛡️', title: 'Proteção contra riscos', desc: 'A IA deteta cláusulas perigosas antes da assinatura.' },
      { icon: '⚡', title: '10× mais rápido', desc: 'Análise em segundos, não horas.' },
      { icon: '🌍', title: '24 idiomas da UE', desc: 'Suporte completo para todos os idiomas da UE.' },
    ],
    ctaTitle: 'Acesso antecipado',
    ctaSub: 'Registe o seu email e seja dos primeiros quando a app lançar no Google Play.',
    placeholder: 'seu@email.pt',
    btnLabel: 'Obter acesso',
    successTitle: 'Está na lista! 🎉',
    successSub: 'Notificaremos primeiro quando a app estiver disponível.',
    trust: ['Sem spam', 'Conforme RGPD', 'Cancelamento a qualquer hora'],
    footer: '© 2025 DocThink · Para freelancers na UE',
    backToWeb: '← Voltar ao site',
    invalidEmail: 'Por favor, introduza um email válido.',
    errorMsg: 'Algo correu mal. Por favor, tente novamente.',
  },
}

function getContent(lang: LangKey): Content {
  return CONTENT[lang] ?? CONTENT.en
}

export default function EarlyAccessPage() {
  const { lang } = useLanguage()
  const c = getContent(lang)

  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    const trimmed = email.trim()
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError(c.invalidEmail)
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/early-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        if (data.error === 'invalid_email') {
          setError(c.invalidEmail)
        } else {
          setError(c.errorMsg)
        }
        return
      }
      setSuccess(true)
    } catch {
      setError(c.errorMsg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.orb1} />
      <div className={styles.orb2} />
      <div className={styles.orb3} />

      {/* NAV */}
      <nav className={styles.nav}>
        <Link href="/" className={styles.logo}>
          <DTLogo size={28} />
          <span className={styles.logoText}>DocThink</span>
        </Link>
        <LanguageSwitcher />
      </nav>

      <div className={styles.content}>
        {/* HERO */}
        <section className={styles.hero}>
          <div className={styles.badge}>
            <span className={styles.badgeDot} />
            {c.badge}
          </div>

          <h1 className={styles.title}>
            {c.title}{' '}
            <span className={styles.titleGrad}>{c.titleHighlight}</span>
          </h1>

          <p className={styles.sub}>{c.sub}</p>

          <div className={styles.appIconWrap}>
            <div className={styles.appIconRing}>
              <div className={styles.appIcon}><DTLogo size={64} /></div>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <div className={styles.features}>
          {c.features.map((f) => (
            <div key={f.title} className={styles.featureCard}>
              <span className={styles.featureIcon}>{f.icon}</span>
              <div className={styles.featureContent}>
                <p className={styles.featureTitle}>{f.title}</p>
                <p className={styles.featureDesc}>{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className={styles.divider} />

        {/* CTA / EMAIL FORM */}
        <section className={styles.cta}>
          {success ? (
            <div className={styles.success}>
              <span className={styles.successEmoji}>✅</span>
              <h2 className={styles.successTitle}>{c.successTitle}</h2>
              <p className={styles.successSub}>{c.successSub}</p>
            </div>
          ) : (
            <>
              <h2 className={styles.ctaTitle}>{c.ctaTitle}</h2>
              <p className={styles.ctaSub}>{c.ctaSub}</p>

              <form onSubmit={handleSubmit} className={styles.form} noValidate>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError('') }}
                  placeholder={c.placeholder}
                  className={`${styles.input}${error ? ' ' + styles.inputError : ''}`}
                  disabled={loading}
                  autoComplete="email"
                />
                <button type="submit" className={styles.btn} disabled={loading}>
                  {loading ? '…' : c.btnLabel}
                </button>
              </form>

              {error && <p className={styles.errorMsg}>{error}</p>}

              <p className={styles.trust}>
                {c.trust.map((t, i) => (
                  <span key={t}>
                    {i > 0 && <span className={styles.trustDot}>·</span>}
                    {t}
                  </span>
                ))}
              </p>
            </>
          )}
        </section>
      </div>

      {/* FOOTER */}
      <footer className={styles.footer}>
        <div className={styles.footerLinks}>
          <Link href="/" className={styles.footerLink}>{c.backToWeb}</Link>
          <Link href="/privacy" className={styles.footerLink}>Privacy</Link>
          <Link href="/terms" className={styles.footerLink}>Terms</Link>
        </div>
        <p className={styles.footerCopy}>{c.footer}</p>
        <a className={styles.madeBy} href="https://assetradigital.agency" target="_blank" rel="noopener">AssetraDigital</a>
      </footer>
    </div>
  )
}
