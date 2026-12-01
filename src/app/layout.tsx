import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import Script from 'next/script'
import { SITE_URL, site } from '@/config/site'
import { robots } from '@/lib/seo'
import { getCategoryIndex, getTopTags, safe } from '@/lib/wp'
import { SiteHeader } from '@/components/Header'
import { SiteFooter } from '@/components/Footer'
import { AutoAds } from '@/components/client/Widgets'
import './globals.css'

// Self-hosted variable fonts (no third-party request, no layout shift)
// Headlines: Playfair Display — high-contrast editorial serif
const playfair = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2', style: 'normal', weight: '400 900' }],
  variable: '--f-display',
  display: 'swap',
  fallback: ['Georgia', 'Times New Roman', 'serif'],
  adjustFontFallback: 'Times New Roman',
})
// Opinion headlines & pull quotes only: loaded on demand, never preloaded
const playfairItalic = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-italic.woff2', style: 'italic', weight: '400 900' }],
  variable: '--f-display-italic',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
})
// Reading text (article body, standfirsts): Source Serif 4 — built for long-form screen reading
const sourceSerif = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2', style: 'normal', weight: '200 900' }],
  variable: '--f-text',
  display: 'swap',
  preload: false,
  fallback: ['Georgia', 'serif'],
  adjustFontFallback: 'Times New Roman',
})
// Interface: DM Sans — clean, friendly, very legible on phones
const dmSans = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2', style: 'normal', weight: '100 1000' }],
  variable: '--f-sans',
  display: 'swap',
  fallback: ['system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
  adjustFontFallback: 'Arial',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${site.name} — Kashmir News, Politics, Human Rights & World News`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  robots,
  manifest: '/manifest.webmanifest',
  alternates: {
    types: { 'application/rss+xml': [{ url: '/feed/', title: `${site.name} — RSS` }] },
  },
  openGraph: { siteName: site.name, locale: site.locale, type: 'website', images: [{ url: site.logoSquare, width: 1200, height: 1200, alt: site.name }] },
  twitter: { card: 'summary_large_image', site: site.twitterHandle },
  formatDetection: { telephone: false },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
  other: { 'msapplication-TileColor': '#b0151f' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1115' },
  ],
  width: 'device-width',
  initialScale: 1,
}

// Follows the phone/computer setting until the reader picks light or dark (saved per browser)
const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.dataset.theme='dark'}catch(e){}`

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [idx, trending] = await Promise.all([safe(getCategoryIndex(), null), safe(getTopTags(14), [])])
  const ga = process.env.NEXT_PUBLIC_GA_ID
  return (
    <html lang="en" className={`${playfair.variable} ${playfairItalic.variable} ${sourceSerif.variable} ${dmSans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href={new URL(process.env.WP_URL || 'https://azaditimes.com').origin} />
      </head>
      <body>
        <SiteHeader idx={idx} trending={trending} />
        <main id="main">{children}</main>
        <SiteFooter idx={idx} />
        <AutoAds />
        {ga && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="lazyOnload" />
            <Script id="ga" strategy="lazyOnload">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}');`}</Script>
          </>
        )}
      </body>
    </html>
  )
}
