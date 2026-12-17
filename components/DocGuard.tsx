'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useUser, useClerk } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import styles from './DocGuard.module.css'
import { useLanguage } from '@/contexts/LanguageContext'
import { getDGT } from '@/lib/i18n-dg'
import ShareButtons from './ShareButtons'
import HistoryScreen from './HistoryScreen'
import { saveToHistory } from '@/lib/analysisHistory'
import DTLogo from './DTLogo'
import AnalysisLoader from './AnalysisLoader'
import { sampleResult } from '@/lib/sample'
import DataNote from './DataNote'
import UnlockPanel, { UnlockWhat, FixOut, EmailOut, unlockText } from './UnlockPanel'

const FREE_LIMIT = 3
const FREE_KEY = 'docguard_free_uses'

function getFreeUses(): number {
  if (typeof window === 'undefined') return 0
  return parseInt(localStorage.getItem(FREE_KEY) ?? '0', 10)
}

// the server keeps the real count; this only mirrors it for the note under the upload buttons
function setFreeUsesLeftStored(left: number) {
  localStorage.setItem(FREE_KEY, String(Math.max(0, FREE_LIMIT - left)))
}

type Screen = 'home' | 'analyzing' | 'result'
type Verdict = 'sign' | 'modify' | 'reject'

interface Risk {
  level: 'red' | 'yellow'
  title: string
  description: string
  quote?: string
  negotiate?: string
  locked?: boolean
}

interface Analysis {
  verdict: Verdict
  verdictCZ: string
  verdictColor: 'green' | 'yellow' | 'red'
  summary: string
  risks: Risk[]
  missing: string[]
  recommendation: string
  id?: string | null
  locked?: boolean
  riskCount?: number
  missingCount?: number
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
}

const VERDICT_EMOJI: Record<Verdict, string> = {
  sign: '✅',
  modify: '⚠️',
  reject: '🚫',
}

async function extractTextFromPDF(file: File): Promise<string> {
  const pdfjsLib = await import('pdfjs-dist')
  pdfjsLib.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`

  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

  let text = ''
  for (let i = 1; i <= Math.min(pdf.numPages, 20); i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    text += content.items.map((item: any) => item.str).join(' ') + '\n'
  }
  return text
}

async function resizeImage(file: File, maxWidth = 1200, quality = 0.70): Promise<{ imageBase64: string; imageType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, maxWidth / img.width)
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      const [, data] = dataUrl.split(',')
      resolve({ imageBase64: data, imageType: 'image/jpeg' })
    }
    img.onerror = reject
    img.src = url
  })
}

async function extractTextFromFile(file: File): Promise<{ text?: string; imageBase64?: string; imageType?: string }> {
  const ext = file.name.split('.').pop()?.toLowerCase()

  if (file.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext ?? '')) {
    const resized = await resizeImage(file)
    return resized
  }

  if (file.type === 'application/pdf' || ext === 'pdf') {
    const text = await extractTextFromPDF(file)
    return { text }
  }

  // TXT, DOCX fallback — read as text
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve({ text: e.target?.result as string })
    reader.onerror = reject
    reader.readAsText(file)
  })
}

export default function DocGuard() {
  const { isSignedIn, user } = useUser()
  const { signOut } = useClerk()
  const router = useRouter()
  const { lang } = useLanguage()
  const dg = getDGT(lang)
  const ut = unlockText(lang)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [screen, setScreen] = useState<Screen>('home')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [docContent, setDocContent] = useState<string>('')
  const [docImageBase64, setDocImageBase64] = useState<string>('')
  const [docImageType, setDocImageType] = useState<string>('')
  const [pages, setPages] = useState<{ base64: string; type: string }[]>([])
  const [stagedFiles, setStagedFiles] = useState<string[]>([])
  const [error, setError] = useState<string>('')
  const [isDragging, setIsDragging] = useState(false)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [analyzeStep, setAnalyzeStep] = useState(0)
  const [showPaywall, setShowPaywall] = useState(false)
  const [freeUsesLeft, setFreeUsesLeft] = useState(FREE_LIMIT)
  const [credits, setCredits] = useState<number | null>(null)
  const [installPrompt, setInstallPrompt] = useState<any>(null)
  const [showInstallBanner, setShowInstallBanner] = useState(false)
  const [isIos, setIsIos] = useState(false)
  const [showIosHint, setShowIosHint] = useState(false)
  const [docName, setDocName] = useState('')
  const [docThumbnail, setDocThumbnail] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [historySaved, setHistorySaved] = useState(false)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [fixOut, setFixOut] = useState<FixOut | null>(null)
  const [emailOut, setEmailOut] = useState<EmailOut | null>(null)
  const [unlockBusy, setUnlockBusy] = useState<UnlockWhat | null>(null)
  const [unlockError, setUnlockError] = useState('')
  const [chatPack, setChatPack] = useState(false)
  const isDemo = analysis?.id === 'demo'
  const showSample = useCallback(() => {
    const d = sampleResult(lang)
    setAnalysis(d.analysis); setFixOut(d.fix); setEmailOut(d.email)
    setChatMessages([]); setHistorySaved(true); setScreen('result')
  }, [lang])

  // an analysis link (?an=…) re-opens it: after signing in, after paying, from another device
  const openAnalysis = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/docguard/unlock?id=${encodeURIComponent(id)}`)
      const d = await res.json()
      if (!res.ok || !d.analysis) { setError(d.error ?? ''); return }
      setAnalysis(d.analysis); setFixOut(d.fix ?? null); setEmailOut(d.email ?? null)
      if (typeof d.credits === 'number') setCredits(d.credits)
      setHistorySaved(true); setScreen('result')
    } catch { /* stay on home */ }
  }, [])

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('an')
    if (id && /^[A-Za-z0-9_-]{16}$/.test(id)) openAnalysis(id)
  // re-read once the sign-in state is known, so unlocked parts show up
  }, [isSignedIn, openAnalysis])

  const unlock = useCallback(async (what: UnlockWhat | 'chat') => {
    const id = analysis?.id
    if (!id || id === 'demo') return
    const here = `${window.location.pathname}?an=${id}`
    if (!isSignedIn) { router.push(`/sign-up?redirect_url=${encodeURIComponent(here)}`); return }
    setUnlockError('')
    if (what !== 'chat') setUnlockBusy(what)
    try {
      const res = await fetch('/api/docguard/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, what }) })
      const d = await res.json().catch(() => ({ error: 'Nepovedlo se to. Zkuste to znovu.' }))
      if (typeof d.credits === 'number') setCredits(d.credits)
      if (res.status === 402 && d.code === 'no_credits') { router.push(`/koupit?need=${d.need ?? 1}&back=${encodeURIComponent(here)}`); return }
      if (!res.ok) { setUnlockError(d.error ?? 'Nepovedlo se to.'); return }
      if (d.report) setAnalysis(d.report)
      if (d.fix) setFixOut(d.fix)
      if (d.email) setEmailOut(d.email)
      if (d.chat) setChatPack(false)
    } catch { setUnlockError('Chyba připojení.') } finally { setUnlockBusy(null) }
  }, [analysis, isSignedIn, router])

  useEffect(() => {
    setFreeUsesLeft(Math.max(0, FREE_LIMIT - getFreeUses()))
  }, [])

  useEffect(() => {
    if (!isSignedIn) return
    fetch('/api/credits')
      .then(r => r.json())
      .then(d => { if (d.credits !== undefined) setCredits(d.credits) })
      .catch(() => {})
  }, [isSignedIn])

  useEffect(() => {
    // Already installed as PWA
    if (window.matchMedia('(display-mode: standalone)').matches) return
    const dismissed = sessionStorage.getItem('install_dismissed')
    if (dismissed) return

    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window.navigator as any).standalone
    if (ios) {
      setIsIos(true)
      setTimeout(() => setShowInstallBanner(true), 3000)
      return
    }

    const handler = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e)
      setTimeout(() => setShowInstallBanner(true), 3000)
    }
    window.addEventListener('beforeinstallprompt', handler as any)
    return () => window.removeEventListener('beforeinstallprompt', handler as any)
  }, [])

  const handleInstall = async () => {
    if (isIos) { setShowIosHint(true); return }
    if (!installPrompt) return
    installPrompt.prompt()
    const { outcome } = await installPrompt.userChoice
    if (outcome === 'accepted') setShowInstallBanner(false)
  }

  const dismissInstall = () => {
    setShowInstallBanner(false)
    sessionStorage.setItem('install_dismissed', '1')
  }

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const chatInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [chatMessages])

  useEffect(() => {
    if (screen !== 'analyzing') return
    const steps = [0, 1, 2]
    const timers = steps.map((s) =>
      setTimeout(() => setAnalyzeStep(s), s * 900)
    )
    return () => timers.forEach(clearTimeout)
  }, [screen])

  const analyze = useCallback(async (
    text?: string,
    imageBase64?: string,
    imageType?: string,
    signedIn?: boolean,
    multiPages?: { base64: string; type: string }[]
  ) => {
    setScreen('analyzing')
    setAnalyzeStep(0)
    setError('')
    setChatMessages([])
    setFixOut(null); setEmailOut(null); setUnlockError(''); setChatPack(false)

    try {
      const body: any = {}
      if (text) body.content = text
      if (multiPages && multiPages.length >= 1) {
        body.pages = multiPages
      } else if (imageBase64) {
        body.imageBase64 = imageBase64; body.imageType = imageType
      }

      const res = await fetch('/api/docguard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const data = await res.json().catch(() => ({ error: 'Analýza se nepovedla. Zkuste to prosím znovu za chvíli.' }))

      if (!res.ok) {
        setScreen('home')
        if (data.code === 'anon_limit') {
          setFreeUsesLeftStored(0); setFreeUsesLeft(0); setShowPaywall(true)
        } else if (data.code === 'no_credits') {
          router.push('/koupit?need=1')
        } else {
          setError(data.error ?? 'Analýza selhala. Zkuste znovu.')
        }
        return
      }

      const { _credits, _freeLeft, ...analysis } = data
      setAnalysis(analysis)
      setScreen('result')
      setHistorySaved(false)
      if (analysis.id) window.history.replaceState(null, '', `${window.location.pathname}?an=${analysis.id}`)
      if (!signedIn && typeof _freeLeft === 'number') {
        setFreeUsesLeftStored(_freeLeft); setFreeUsesLeft(_freeLeft)
      } else if (_credits !== null && _credits !== undefined) {
        setCredits(_credits)
      }
    } catch (err: any) {
      setError(err.message ?? 'Síťová chyba. Zkontrolujte připojení.')
      setScreen('home')
    }
  }, [router])

  const handleFile = useCallback(async (file: File) => {
    if (!file) return
    setError('')

    try {
      const result = await extractTextFromFile(file)

      if (result.imageBase64) {
        const newPage = { base64: result.imageBase64, type: result.imageType ?? 'image/jpeg' }
        setPages(prev => {
          if (prev.length === 0) setDocThumbnail(result.imageBase64!)
          return [...prev, newPage]
        })
        if (!docName) setDocName(file.name || 'Photo')
      } else if (result.text) {
        const trimmed = result.text.trim()
        if (!trimmed) {
          setError(dg.errEmpty)
          return
        }
        // Append text from multiple documents
        setDocContent(prev => prev ? prev + '\n\n---\n\n' + trimmed : trimmed)
        setStagedFiles(prev => [...prev, file.name])
        if (!docName) setDocName(file.name || 'Document')
      } else {
        setError(dg.errUnsupported)
      }
    } catch (err: any) {
      setError(dg.errRead)
    }
  }, [dg])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  const sendChat = useCallback(async () => {
    if (!chatInput.trim() || chatLoading) return

    const userMsg = chatInput.trim()
    setChatInput('')
    setChatLoading(true)

    const newMessages: ChatMessage[] = [...chatMessages, { role: 'user', content: userMsg }]
    setChatMessages(newMessages)

    // Add streaming assistant message
    setChatMessages(prev => [...prev, { role: 'assistant', content: '', streaming: true }])

    try {
      const history = newMessages.slice(0, -1).map(m => ({ role: m.role, content: m.content }))

      const res = await fetch('/api/docguard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: docContent || undefined,
          imageBase64: docImageBase64 || undefined,
          imageType: docImageType || undefined,
          pages: pages.length > 0 ? pages : undefined,
          chatHistory: history,
          userMessage: userMsg,
          analysisId: analysis?.id ?? undefined,
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Analýza se nepovedla. Zkuste to prosím znovu za chvíli.' }))
        if (data.code === 'chat_pack') setChatPack(true)
        if (res.status === 401) { router.push(`/sign-up?redirect_url=${encodeURIComponent(window.location.pathname + window.location.search)}`) }
        setChatMessages(prev => {
          const updated = [...prev]
          updated[updated.length - 1] = { role: 'assistant', content: data.error ?? 'Chyba odpovědi.' }
          return updated
        })
        return
      }

      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let accumulated = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        accumulated += decoder.decode(value, { stream: true })
        setChatMessages(prev => {
          const updated = [...prev]
          updated[updated.length - 1] = { role: 'assistant', content: accumulated, streaming: true }
          return updated
        })
      }

      setChatMessages(prev => {
        const updated = [...prev]
        updated[updated.length - 1] = { role: 'assistant', content: accumulated, streaming: false }
        return updated
      })
    } catch (err: any) {
      setChatMessages(prev => {
        const updated = [...prev]
        updated[updated.length - 1] = { role: 'assistant', content: 'Chyba připojení.' }
        return updated
      })
    } finally {
      setChatLoading(false)
    }
  }, [chatInput, chatLoading, chatMessages, docContent, docImageBase64, docImageType, pages, analysis, router])

  // Auto-save every completed analysis to IndexedDB history
  useEffect(() => {
    if (screen !== 'result' || !analysis || historySaved) return
    const name = docName || stagedFiles[0] || 'Contract'
    setHistorySaved(true)
    saveToHistory(analysis, { documentName: name, thumbnailBase64: docThumbnail, language: lang }).catch(() => {})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, analysis])

  const handleShareLink = useCallback(async (): Promise<string | null> => {
    if (!analysis) return null
    if (shareUrl) return shareUrl
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysis, docName: docName || stagedFiles[0] || undefined }),
      })
      const data = await res.json().catch(() => ({ error: 'Analýza se nepovedla. Zkuste to prosím znovu za chvíli.' }))
      if (data.id) {
        const url = `${window.location.origin}/share/${data.id}`
        setShareUrl(url)
        return url
      }
    } catch {}
    return null
  }, [analysis, docName, stagedFiles, shareUrl])

  const resetAll = useCallback(() => {
    setScreen('home')
    setAnalysis(null)
    setDocContent('')
    setDocImageBase64('')
    setDocImageType('')
    setPages([])
    setStagedFiles([])
    setError('')
    setChatMessages([])
    setChatInput('')
    setAnalyzeStep(0)
    setDocName('')
    setDocThumbnail('')
    setHistorySaved(false)
    setShareUrl(null)
    setFixOut(null); setEmailOut(null); setUnlockError(''); setChatPack(false)
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  const verdictColorClass = analysis ? {
    green: styles.verdictCircleGreen,
    yellow: styles.verdictCircleYellow,
    red: styles.verdictCircleRed,
  }[analysis.verdictColor] : ''

  const verdictLabelClass = analysis ? {
    green: styles.verdictLabelGreen,
    yellow: styles.verdictLabelYellow,
    red: styles.verdictLabelRed,
  }[analysis.verdictColor] : ''

  return (
    <div className={styles.app}>
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.docx,image/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          files.forEach(f => handleFile(f))
          e.target.value = ''
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }}
      />

      {/* ── HISTORY OVERLAY ── */}
      {showHistory && <HistoryScreen onBack={() => setShowHistory(false)} />}

      {/* ── GLOBAL NAV (all screens) ── */}
      <nav className={styles.nav}>
        <div className={styles.navLogo}>
          <DTLogo size={26} />
          <span className={styles.navLogoText}>DocThink</span>
        </div>
        <div className={styles.navRight}>
          {isSignedIn && credits !== null && (
            <button
              className={`${styles.creditsChip} ${credits <= 3 ? styles.creditsChipLow : ''}`}
              onClick={() => router.push('/koupit')}
              title={dg.buyCredits}
            >
              <span className={styles.creditsNum}>{credits}</span>
              <span className={styles.creditsLabel}>kr</span>
            </button>
          )}
          {isSignedIn && (
            <button className={styles.buyBtn} onClick={() => router.push('/koupit')}>
              {dg.navBuy}
            </button>
          )}
          {isSignedIn && (
            <div className={styles.userMenuWrap}>
              <button
                className={styles.userAvatarBtn}
                onClick={() => setShowUserMenu(v => !v)}
              >
                {user?.imageUrl
                  ? <img src={user.imageUrl} className={styles.userAvatar} alt="avatar" />
                  : <span className={styles.userAvatarInitial}>{user?.firstName?.[0] ?? user?.emailAddresses?.[0]?.emailAddress?.[0] ?? '?'}</span>
                }
              </button>
              {showUserMenu && (
                <div className={styles.userMenu}>
                  <div className={styles.userMenuEmail}>{user?.emailAddresses?.[0]?.emailAddress}</div>
                  <button className={styles.userMenuItem} onClick={() => { setShowUserMenu(false); router.push('/koupit') }}>
                    {dg.buyCredits}
                  </button>
                  <button className={styles.userMenuItem} onClick={async () => {
                    setShowUserMenu(false)
                    if (!user?.id) return
                    const link = `${window.location.origin}/r/${user.id.slice(5)}`
                    await navigator.clipboard.writeText(link).catch(() => {})
                    alert(`Referral link zkopírován:\n${link}`)
                  }}>
                    🎁 Kopírovat referral link
                  </button>
                  <button className={styles.userMenuItem} onClick={() => { setShowUserMenu(false); signOut(() => router.push('/')) }}>
                    {dg.signOut}
                  </button>
                </div>
              )}
            </div>
          )}
          <button
            className={styles.historyBtn}
            onClick={() => setShowHistory(true)}
            title={dg.history}
          >
            🕐
          </button>
          {!isSignedIn && (
            <button className={styles.loginBtn} onClick={() => router.push('/sign-in')}>
              {dg.navLogin}
            </button>
          )}
        </div>
      </nav>

      {/* ── HOME ── */}
      {screen === 'home' && (
        <div className={styles.homeScreen}>
          <div className={styles.homeHeader}>
            <p className={styles.tagline}>{dg.tagline}</p>
          </div>

          <div
            className={`${styles.uploadZone} ${isDragging ? styles.uploadZoneDrag : ''}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className={styles.uploadZoneOrb} />
            <div className={styles.uploadIcon}>📄</div>
            <p className={styles.uploadTitle}>{dg.uploadTitle}</p>
            <p className={styles.uploadSub}>{dg.uploadSub}</p>
            <div className={styles.uploadFormats}>
              {['PDF', 'DOCX', 'TXT', 'JPG', 'PNG'].map(f => (
                <span key={f} className={styles.formatBadge}>{f}</span>
              ))}
            </div>
          </div>

          {error && (
            <div className={styles.errorBanner}>
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* Staged content — photos + documents */}
          {(pages.length > 0 || stagedFiles.length > 0) && (
            <div className={styles.pagesWrap}>
              {pages.length > 0 && (
                <div className={styles.pagesRow}>
                  {pages.map((p, i) => (
                    <div key={i} className={styles.pageThumb}>
                      <img src={`data:${p.type};base64,${p.base64}`} alt={`Strana ${i + 1}`} />
                      <button
                        className={styles.pageRemove}
                        onClick={() => setPages(prev => prev.filter((_, j) => j !== i))}
                      >×</button>
                      <span className={styles.pageNum}>{i + 1}</span>
                    </div>
                  ))}
                </div>
              )}
              {stagedFiles.length > 0 && (
                <div className={styles.stagedFilesList}>
                  {stagedFiles.map((name, i) => (
                    <div key={i} className={styles.stagedFileChip}>
                      <span>📄 {name}</span>
                      <button
                        className={styles.pageRemove}
                        style={{ position: 'static', width: 16, height: 16, fontSize: 10 }}
                        onClick={() => {
                          setStagedFiles(prev => prev.filter((_, j) => j !== i))
                          // Rebuild docContent without this file is complex; just clear all text if removing
                          if (stagedFiles.length === 1) setDocContent('')
                        }}
                      >×</button>
                    </div>
                  ))}
                </div>
              )}
              <div className={styles.pagesActions}>
                <button
                  className={styles.btnAddPage}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  📷 + foto
                </button>
                <button
                  className={styles.btnAddPage}
                  onClick={() => fileInputRef.current?.click()}
                >
                  📎 + dokument
                </button>
                <button
                  className={styles.btnAnalyze}
                  onClick={() => analyze(docContent || undefined, undefined, undefined, !!isSignedIn, pages.length > 0 ? pages : undefined)}
                >
                  🔍 Analyzovat {pages.length + stagedFiles.length > 1 ? `(${pages.length + stagedFiles.length})` : ''}
                </button>
              </div>
            </div>
          )}

          <div className={styles.uploadActions} style={{ display: (pages.length > 0 || stagedFiles.length > 0) ? 'none' : undefined }}>
            <button
              className={styles.btnCamera}
              onClick={() => cameraInputRef.current?.click()}
            >
              {dg.btnCamera}
            </button>
            <button
              className={styles.btnUpload}
              onClick={() => fileInputRef.current?.click()}
            >
              {dg.btnUpload}
            </button>
          </div>

          <div className={styles.offer}>
            <p className={styles.offerLine}><b>{ut.offerFree}</b> {ut.offerFreeText}</p>
            <p className={styles.offerLine}><b>{ut.offerPaid}</b> {ut.offerPaidText}</p>
            <button className={styles.offerLink} onClick={showSample}>{ut.offerSample} →</button>
          </div>

          {!isSignedIn && freeUsesLeft > 0 && (
            <p className={styles.freeUsesNote}>
              {freeUsesLeft === FREE_LIMIT ? dg.freeStart : dg.freeLeft(freeUsesLeft)}
            </p>
          )}
          {!isSignedIn && freeUsesLeft === 0 && (
            <p className={styles.freeUsesNote} style={{ color: 'var(--dt-danger-text)' }}>
              {dg.freeExhausted}
            </p>
          )}

          <div className={styles.footerLinks}>
            <a href="/disclaimer" className={styles.footerLink}>{dg.footerDisclaimer}</a>
            <span className={styles.footerDot}>·</span>
            <a href="/terms" className={styles.footerLink}>{dg.footerTerms}</a>
            <span className={styles.footerDot}>·</span>
            <a href="/privacy" className={styles.footerLink}>{dg.footerPrivacy}</a>
            <span className={styles.footerDot}>·</span>
            <a href="/feedback" className={styles.footerLink}>{dg.footerFeedback}</a>
          </div>
        </div>
      )}

      {/* ── ANALYZING ── */}
      {screen === 'analyzing' && (
        <AnalysisLoader
          currentStep={analyzeStep}
          steps={dg.steps}
          title={dg.analyzingTitle}
          subtitle={dg.analyzingSub}
        />
      )}

      {/* ── RESULT ── */}
      {screen === 'result' && analysis && (
        <div className={styles.resultScreen}>
          {/* Top bar */}
          <div className={styles.resultTopBar}>
            <button className={styles.newAnalysisBtn} onClick={resetAll}>
              {dg.newBtn}
            </button>
            <span className={styles.topBarTitle}>{dg.resultTitle}</span>
            {isSignedIn && credits !== null ? (
              <button
                className={`${styles.creditsChip} ${credits <= 3 ? styles.creditsChipLow : ''}`}
                onClick={() => router.push('/koupit')}
              >
                <span className={styles.creditsNum}>{credits}</span>
                <span className={styles.creditsLabel}>kr</span>
              </button>
            ) : (
              <div style={{ width: 56 }} />
            )}
          </div>

          {/* Scrollable body */}
          <div className={styles.resultBody}>
            {isDemo && (
              <div className={styles.demoBanner}>
                <span>{ut.demoBanner}</span>
                <button onClick={resetAll}>{ut.demoTry}</button>
              </div>
            )}
            {/* Verdict */}
            <div className={styles.verdictSection}>
              <div className={`${styles.verdictCircle} ${verdictColorClass}`}>
                {VERDICT_EMOJI[analysis.verdict]}
              </div>
              <div className={`${styles.verdictLabel} ${verdictLabelClass}`}>
                {analysis.verdictCZ}
              </div>
              <p className={styles.verdictSummary}>{analysis.summary}</p>
            </div>

            {/* Recommendation */}
            {analysis.recommendation && (
              <div className={styles.recommendationCard}>
                <p className={styles.recommendationTitle}>{dg.recommendationTitle}</p>
                <p className={styles.recommendationText}>{analysis.recommendation}</p>
              </div>
            )}

            {/* Risks */}
            {analysis.risks.length > 0 && (
              <div className={styles.risksSection}>
                <p className={styles.sectionTitle}>{dg.risksTitle} ({analysis.risks.length})</p>
                {analysis.risks.map((risk, i) => (
                  <div
                    key={i}
                    className={`${styles.riskItem} ${risk.level === 'red' ? styles.riskItemRed : styles.riskItemYellow}`}
                    style={{ animationDelay: `${i * 0.08}s` }}
                  >
                    <div className={`${styles.riskDot} ${risk.level === 'red' ? styles.riskDotRed : styles.riskDotYellow}`} />
                    <div className={styles.riskContent}>
                      <p className={styles.riskTitle}>{risk.locked ? '🔒 ' : ''}{risk.title}</p>
                      {risk.locked
                        ? <p className={`${styles.riskDesc} ${styles.riskLocked}`}>{ut.lockedRisk}</p>
                        : <>
                            {risk.quote && <p className={styles.riskQuote}>„{risk.quote}“</p>}
                            <p className={styles.riskDesc}>{risk.description}</p>
                            {risk.negotiate && <p className={styles.riskAsk}><strong>{ut.ask}:</strong> {risk.negotiate}</p>}
                          </>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Missing */}
            {analysis.missing.length > 0 && (
              <div className={styles.missingSection}>
                <p className={styles.sectionTitle}>{dg.missingTitle}</p>
                {analysis.missing.map((item, i) => (
                  <div
                    key={i}
                    className={styles.missingItem}
                    style={{ animationDelay: `${(analysis.risks.length + i) * 0.08}s` }}
                  >
                    <span className={styles.missingIcon}>○</span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            )}

            {analysis.id && (
              <UnlockPanel
                lang={lang}
                demo={isDemo}
                locked={!!analysis.locked}
                lockedRisks={Math.max(0, (analysis.riskCount ?? analysis.risks.length) - 1)}
                missingCount={analysis.missingCount ?? analysis.missing.length}
                signedIn={!!isSignedIn}
                credits={credits}
                fix={fixOut}
                email={emailOut}
                busy={unlockBusy}
                error={unlockError}
                onUnlock={unlock}
              />
            )}

            {!isDemo && (
              <DataNote
                lang={lang}
                id={analysis.id ?? null}
                shareId={shareUrl ? shareUrl.split('/share/')[1] ?? null : null}
                onDeleted={() => {
                  setAnalysis({ ...analysis, id: null }); setShareUrl(null); setChatMessages([])
                  window.history.replaceState(null, '', window.location.pathname)
                }}
              />
            )}

            <p className={styles.legalNote}>{ut.legal}</p>
            <div style={{ height: 8 }} />
          </div>

          {/* Share row */}
          {!isDemo && <ShareButtons
            analysis={analysis}
            docName={docName || stagedFiles[0] || undefined}
            onShareLink={handleShareLink}
          />}

          {/* Chat section */}
          {!isDemo && <div className={styles.chatSection}>
            {chatMessages.length > 0 && (
              <div className={styles.chatMessages}>
                {chatMessages.map((msg, i) => (
                  <div
                    key={i}
                    className={`${styles.chatBubble} ${msg.role === 'user' ? styles.chatBubbleUser : styles.chatBubbleAssistant}`}
                  >
                    {msg.content}
                    {msg.streaming && <span className={styles.cursor} />}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
            )}
            {chatPack && (
              <button className={styles.chatPackBtn} onClick={() => unlock('chat')}>
                {ut.chatPack}
              </button>
            )}
            {chatMessages.length === 0 && analysis.id && (
              <p className={styles.chatHint}>{ut.chatHint}</p>
            )}
            <div className={styles.chatInputRow}>
              <input
                ref={chatInputRef}
                className={styles.chatInput}
                placeholder={dg.chatPlaceholder}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat() } }}
                disabled={chatLoading}
              />
              <button
                className={styles.chatSendBtn}
                onClick={sendChat}
                disabled={!chatInput.trim() || chatLoading}
              >
                {chatLoading ? '⏳' : '↑'}
              </button>
            </div>
          </div>}
        </div>
      )}

      {/* ── PAYWALL MODAL ── */}
      {showPaywall && (
        <div className={styles.paywallOverlay} onClick={() => setShowPaywall(false)}>
          <div className={styles.paywallModal} onClick={e => e.stopPropagation()}>
            <div className={styles.paywallShield}><DTLogo size={52} /></div>
            <h2 className={styles.paywallTitle}>
              {freeUsesLeft === 0 ? dg.paywallTitleLogin : dg.paywallTitle}
            </h2>
            <p className={styles.paywallSub}>
              {freeUsesLeft === 0 ? dg.paywallSubLogin : dg.paywallSub}
            </p>

            <div className={styles.paywallFeatures}>
              {dg.paywallFeatures.map((text, i) => (
                <div key={i} className={styles.paywallFeature}>
                  <span>{text}</span>
                </div>
              ))}
            </div>

            <button
              className={styles.paywallCta}
              onClick={() => router.push('/sign-up')}
            >
              {dg.paywallCta}
            </button>
            <button
              className={styles.paywallLogin}
              onClick={() => router.push('/sign-in')}
            >
              {dg.paywallLogin}
            </button>
            <button
              className={styles.paywallClose}
              onClick={() => setShowPaywall(false)}
            >
              {dg.paywallClose}
            </button>
          </div>
        </div>
      )}

      {/* ── PWA INSTALL BANNER ── */}
      {showInstallBanner && !showIosHint && (
        <div className={styles.installBanner}>
          <button className={styles.installBannerInner} onClick={handleInstall}>
            <span className={styles.installIcon}>⬇️</span>
            <span className={styles.installText}>
              <strong>{isIos ? 'Přidat na plochu' : 'Stáhnout aplikaci'}</strong>
              <span>{isIos ? 'Klepni sem pro návod' : 'Zdarma • funguje offline'}</span>
            </span>
          </button>
          <button className={styles.installClose} onClick={dismissInstall}>×</button>
        </div>
      )}
      {showIosHint && (
        <div className={styles.installBanner}>
          <div className={styles.iosHint}>
            <strong style={{color:'var(--dt-fg)', fontSize:14}}>Jak přidat na plochu:</strong>
            <p>1. Klepni na <strong>Sdílet</strong> ⎙ dole v Safari</p>
            <p>2. Vyber <strong>„Přidat na plochu"</strong></p>
            <p>3. Potvrď tlačítkem <strong>„Přidat"</strong></p>
          </div>
          <button className={styles.installClose} onClick={dismissInstall}>×</button>
        </div>
      )}
    </div>
  )
}
