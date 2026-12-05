/** Root layout of the Urdu edition (/urdu): right-to-left, Urdu fonts, Urdu header & footer. */
import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import { SITE_URL } from '@/config/site'
import { ur } from '@/config/urdu'
import { robots } from '@/lib/seo'
import { setLang } from '@/lib/i18n'
import { getUrCategoryIndex, getUrTopTags, safe } from '@/lib/wp-ur'
import { UrFooter, UrHeader } from '@/components/ur/Chrome'
import { AutoAds } from '@/components/client/Widgets'
import { SignupNudge } from '@/components/client/Members'
import '../globals.css'
import { dmSansUr, naskh, nastaliq } from '../fonts-ur'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${ur.name} — کشمیر کی تازہ ترین خبریں`, template: `%s | ${ur.name}` },
  description: ur.description,
  applicationName: ur.name,
  robots,
  manifest: '/manifest.webmanifest',
  alternates: { types: { 'application/rss+xml': [{ url: '/urdu/feed/', title: `${ur.name} — RSS` }] } },
  openGraph: { siteName: ur.name, locale: ur.locale, type: 'website', images: [{ url: '/brand/og-logo.jpg', width: 1200, height: 1200, alt: ur.name }] },
  twitter: { card: 'summary_large_image', site: '@azaditimes' },
  formatDetection: { telephone: false },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1115' },
  ],
  width: 'device-width',
  initialScale: 1,
}

const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.dataset.theme='dark';if(/(^|; )at_plan=premium/.test(document.cookie))document.documentElement.classList.add('ad-free');if(/(^|; )at_name=/.test(document.cookie))document.documentElement.classList.add('signed-in')}catch(e){}`

export default async function UrduLayout({ children }: { children: React.ReactNode }) {
  setLang('ur')
  const [idx, trending] = await Promise.all([safe(getUrCategoryIndex(), null), safe(getUrTopTags(14), [])])
  setLang('ur')
  const ga = process.env.NEXT_PUBLIC_GA_ID
  return (
    <html lang="ur" dir="rtl" className={`${nastaliq.variable} ${naskh.variable} ${dmSansUr.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="ur">
        <UrHeader idx={idx} trending={trending} />
        <main id="main">{children}</main>
        <UrFooter idx={idx} />
        <AutoAds />
        <SignupNudge />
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
