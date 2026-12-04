import type { Metadata, Viewport } from 'next'
import { Geist, Archivo, JetBrains_Mono } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import { LanguageProvider } from '@/contexts/LanguageContext'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import ThemeToggle from '@/components/ThemeToggle'
import './globals.css'

const geist = Geist({ subsets: ['latin', 'latin-ext'], variable: '--font-geist' })
const archivo = Archivo({ subsets: ['latin', 'latin-ext'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' })
const mono = JetBrains_Mono({ subsets: ['latin', 'latin-ext'], variable: '--font-mono', display: 'swap', preload: false })

// Sets data-theme before the first paint: the stored choice, otherwise the system setting.
// Tells Google the site's name and logo (shown next to the result in search).
const JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': 'https://docthink.app/#org', name: 'DocThink', url: 'https://docthink.app/', logo: { '@type': 'ImageObject', url: 'https://docthink.app/logo.png', width: 512, height: 512 } },
    { '@type': 'WebSite', name: 'DocThink', url: 'https://docthink.app/', publisher: { '@id': 'https://docthink.app/#org' } },
  ],
})

const THEME_SCRIPT = `try{var t=localStorage.getItem('dt:theme');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`

export const metadata: Metadata = {
  title: 'DocThink — Chráním tě před špatnou smlouvou',
  description: 'Nahraj smlouvu, AI analyzuje rizika za 10 sekund. Verdikt: podepsat / upravit / odmítnout.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'DocThink',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eef0ee' },
    { media: '(prefers-color-scheme: dark)', color: '#070808' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="cs" data-theme="dark" className={`${geist.variable} ${archivo.variable} ${mono.variable}`} suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
          <link rel="manifest" href="/manifest.json" />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
          <meta name="mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
          <meta name="apple-mobile-web-app-title" content="DocThink" />
        </head>
        <body>
          <script dangerouslySetInnerHTML={{ __html: `if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js')}` }} />
          <LanguageProvider>
            {children}
            <LanguageSwitcher />
            <ThemeToggle />
          </LanguageProvider>
        </body>
      </html>
    </ClerkProvider>
  )
}
