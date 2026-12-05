'use client'

/**
 * Google "Add as a preferred source" button (Top Stories / Discover / News).
 * Google's script is loaded only when the button scrolls near the screen, so it costs nothing up front.
 * Until it renders (or if it is blocked), our own button links to the same Google page.
 * Docs: https://developers.google.com/search/docs/appearance/preferred-sources
 */
import { useEffect, useRef, useState } from 'react'
import { SITE_URL } from '@/config/site'

const HOST = (() => {
  try {
    return new URL(SITE_URL).host.replace(/^www\./, '')
  } catch {
    return 'azaditimes.com'
  }
})()
const DEEPLINK = `https://google.com/preferences/source?q=${HOST}`
let loaded = false

const T = {
  en: { title: 'Follow The Azadi Times on Google', text: 'Add us as a preferred source to see more of our stories in Google Search and Discover.', btn: 'Add on Google' },
  ur: { title: 'گوگل پر دی آزادی ٹائمز کو فالو کریں', text: 'ہمیں ترجیحی ذریعہ بنائیں تاکہ گوگل سرچ اور ڈسکور میں ہماری خبریں زیادہ نظر آئیں۔', btn: 'گوگل پر شامل کریں' },
}

export function PreferredSource({ lang = 'en', compact = false }: { lang?: 'en' | 'ur'; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [dark, setDark] = useState(false)
  const t = T[lang]

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark')
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        if (loaded) return
        loaded = true
        const s = document.createElement('script')
        s.async = true
        s.src = 'https://news.google.com/swg/js/v1/publisher.js'
        document.head.appendChild(s)
      },
      { rootMargin: '400px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={ref} className={`pref-src${compact ? ' pref-src--compact' : ''}`}>
      <div className="pref-src__copy">
        <GoogleG />
        <div>
          <p className="pref-src__title">{t.title}</p>
          {!compact && <p className="pref-src__text">{t.text}</p>}
        </div>
      </div>
      <div className="pref-src__action">
        <div className="pref-src__g" {...{ 'google-add-preferred-source-btn': '', 'data-theme': dark ? 'dark' : 'light' }} />
        <a className="btn btn-ghost btn-sm pref-src__fallback" href={DEEPLINK} target="_blank" rel="noopener">
          {t.btn}
        </a>
      </div>
    </div>
  )
}

const GoogleG = () => (
  <svg className="pref-src__logo" width="28" height="28" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
)
