'use client'

/**
 * Google "Add as a preferred source" (Top Stories / Discover / News), in Google's manual mode:
 * our own small button triggers Google's flow, which returns the reader to the article afterwards.
 * Google's script loads only when the button is near the screen; until then (or if blocked) the button
 * opens Google's preferences page directly.
 * Docs: https://developers.google.com/search/docs/appearance/preferred-sources
 */
import { useEffect, useRef, useState } from 'react'

const HOST = 'azaditimes.com'
const DEEPLINK = `https://google.com/preferences/source?q=${HOST}`

type PS = { init: (o: { theme?: string; lang?: string; label?: string }) => void; addPreferredSource: () => void }
let lib: PS | null = null
let loading = false
function loadLib(lang: string) {
  if (loading) return
  loading = true
  const w = self as unknown as { PREFERRED_SOURCE?: ((p: PS) => void)[] }
  ;(w.PREFERRED_SOURCE = w.PREFERRED_SOURCE || []).push((p) => {
    p.init({ theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', lang, label: 'source' })
    lib = p
  })
  const s = document.createElement('script')
  s.async = true
  s.setAttribute('preferred-sources-control', 'manual')
  s.src = 'https://news.google.com/swg/js/v1/publisher.js'
  document.head.appendChild(s)
}

const T = {
  en: { btn: 'Add us on Google', aria: 'Add us on Google as a preferred source', title: 'Follow The Azadi Times on Google', text: 'Add us as a preferred source to see more of our stories in Google Search and Discover.' },
  ur: { btn: 'گوگل پر شامل کریں', aria: 'گوگل پر شامل کریں — ترجیحی ذریعہ', title: 'گوگل پر دی آزادی ٹائمز کو فالو کریں', text: 'ہمیں ترجیحی ذریعہ بنائیں تاکہ گوگل سرچ اور ڈسکور میں ہماری خبریں زیادہ نظر آئیں۔' },
}

/** Small pill (beside Listen). `card` adds a short explanation — used on the home pages. */
export function PreferredSource({ lang = 'en', card = false }: { lang?: 'en' | 'ur'; card?: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const [, force] = useState(0)
  const t = T[lang]

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      (e) => {
        if (!e.some((x) => x.isIntersecting)) return
        io.disconnect()
        loadLib(lang)
        setTimeout(() => force((n) => n + 1), 3000)
      },
      { rootMargin: '300px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [lang])

  const button = (
    <a
      ref={ref}
      href={DEEPLINK}
      target="_blank"
      rel="noopener"
      className="pref-btn"
      aria-label={t.aria}
      onClick={(e) => {
        if (!lib) return // not loaded yet: the link opens Google's page instead
        e.preventDefault()
        lib.addPreferredSource()
      }}
    >
      <GoogleG />
      <span>{t.btn}</span>
    </a>
  )
  if (!card) return button
  return (
    <div className="pref-src">
      <div className="pref-src__copy">
        <div>
          <p className="pref-src__title">{t.title}</p>
          <p className="pref-src__text">{t.text}</p>
        </div>
      </div>
      {button}
    </div>
  )
}

const GoogleG = () => (
  <svg className="pref-btn__g" width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
)
