'use client'

import { useEffect, useRef, useState } from 'react'
import { FacebookIcon, LinkIcon, ShareIcon, TelegramIcon, WhatsAppIcon, XIcon, CheckIcon } from '../Icons'

/* ------------------------------------------------------------- Ads
   Space is always reserved (no layout shift) and the AdSense script only loads
   when a slot comes near the viewport — so ads never slow down the first paint. */
const AD_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || ''
const SLOTS: Record<string, string | undefined> = {
  leader: process.env.NEXT_PUBLIC_ADSENSE_SLOT_LEADER,
  rect: process.env.NEXT_PUBLIC_ADSENSE_SLOT_RECT,
  inline: process.env.NEXT_PUBLIC_ADSENSE_SLOT_INARTICLE,
}
const SHOW_PLACEHOLDERS = process.env.NEXT_PUBLIC_AD_PLACEHOLDERS === 'true'
let scriptPromise: Promise<boolean> | null = null
function loadAdsense() {
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve) => {
    const s = document.createElement('script')
    s.async = true
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`
    s.crossOrigin = 'anonymous'
    s.onload = () => resolve(true)
    s.onerror = () => resolve(false)
    document.head.appendChild(s)
  })
  return scriptPromise
}

/** Premium members read without ads (the <html class="ad-free"> flag is set before paint from the at_plan cookie). */
export const adFree = () => typeof document !== 'undefined' && document.documentElement.classList.contains('ad-free')

/**
 * Loads AdSense once, after the page has finished loading. This also enables Google Auto ads
 * (extra ads Google places itself, if Auto ads is on in AdSense). Set NEXT_PUBLIC_ADSENSE_AUTO=false to use only our fixed slots.
 */
export function AutoAds() {
  useEffect(() => {
    if (!AD_CLIENT || process.env.NEXT_PUBLIC_ADSENSE_AUTO === 'false' || adFree()) return
    const start = () => void loadAdsense()
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback
    const run = () => (idle ? idle(start, { timeout: 4000 }) : setTimeout(start, 2500))
    if (document.readyState === 'complete') run()
    else window.addEventListener('load', run, { once: true })
  }, [])
  return null
}

const HOUSE = {
  en: [
    { kicker: 'Azadi Premium', title: 'Read The Azadi Times without ads', text: 'Ad-free pages, members-only reporting and the weekly Kashmir Brief.', cta: 'See membership', href: '/membership/' },
    { kicker: 'Free account', title: 'Save stories, listen to articles, join the debate', text: 'Create your free Azadi account in 20 seconds.', cta: 'Join free', href: '/account/join/' },
  ],
  ur: [
    { kicker: 'آزادی پریمیم', title: 'اشتہارات کے بغیر خبریں پڑھیں', text: 'بغیر اشتہار صفحات، صرف ممبران کے لیے خصوصی رپورٹس۔', cta: 'ممبرشپ دیکھیں', href: '/membership/' },
    { kicker: 'مفت اکاؤنٹ', title: 'خبریں محفوظ کریں، سنیں اور تبصرہ کریں', text: 'صرف 20 سیکنڈ میں مفت اکاؤنٹ بنائیں۔', cta: 'مفت شامل ہوں', href: '/account/join/' },
  ],
}

/**
 * A fixed ad slot. Its height is reserved before anything loads, so the page never jumps.
 * If Google has no ad to show (or the ad is blocked) the same box shows our own promotion instead of empty space.
 */
export function AdSlot({ kind = 'leader', className = '' }: { kind?: 'leader' | 'rect' | 'inline'; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [house, setHouse] = useState(false)
  const [lang, setLang] = useState<'en' | 'ur'>('en')
  const slot = SLOTS[kind]
  const cls = `ad ad--${kind}${house ? ' ad--house' : ''} ${className}`
  useEffect(() => {
    setLang(document.documentElement.lang === 'ur' ? 'ur' : 'en')
    if (!AD_CLIENT || !slot || !ref.current || adFree()) return
    const el = ref.current
    let timer: ReturnType<typeof setTimeout> | undefined
    const io = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        const ok = await loadAdsense()
        if (!ok) return setHouse(true) // blocked
        try {
          ;((window as unknown as { adsbygoogle: unknown[] }).adsbygoogle ||= []).push({})
        } catch {}
        // nothing came back in time → show our promotion in the reserved space
        timer = setTimeout(() => {
          const ins = el.querySelector('ins')
          if (ins && !ins.getAttribute('data-ad-status') && !ins.querySelector('iframe')) setHouse(true)
        }, 8000)
      },
      { rootMargin: '600px 0px' },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      if (timer) clearTimeout(timer)
    }
  }, [slot])

  if (!AD_CLIENT || !slot) {
    return SHOW_PLACEHOLDERS ? <div className={`${cls} ad--placeholder`} aria-hidden="true">Ad space · {kind === 'rect' ? '300×250' : '970×90 / 336×280'}</div> : null
  }
  const promo = HOUSE[lang][kind === 'inline' ? 1 : 0]
  return (
    <div ref={ref} className={cls}>
      {/* exact size per screen width (set in CSS) — the ad can never be taller than the space we reserved */}
      <ins className="adsbygoogle ad-ins" data-ad-client={AD_CLIENT} data-ad-slot={slot} />
      <a className="ad__house" href={promo.href} tabIndex={-1}>
        <span className="ad__house-kicker">{promo.kicker}</span>
        <strong>{promo.title}</strong>
        <span className="ad__house-text">{promo.text}</span>
        <span className="btn btn-red btn-sm">{promo.cta}</span>
      </a>
    </div>
  )
}

/* ------------------------------------------------------------- Share */
export function ShareBar({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false)
  const [native, setNative] = useState(false)
  useEffect(() => setNative(typeof navigator !== 'undefined' && !!navigator.share), [])
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(title)
  return (
    <div className="share" aria-label="Share this article">
      <a className="share--wa" href={`https://wa.me/?text=${t}%20${u}`} target="_blank" rel="noopener" aria-label="Share on WhatsApp"><WhatsAppIcon /></a>
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener" aria-label="Share on Facebook"><FacebookIcon /></a>
      <a href={`https://twitter.com/intent/tweet?url=${u}&text=${t}&via=azaditimes`} target="_blank" rel="noopener" aria-label="Share on X"><XIcon size={16} /></a>
      <a href={`https://t.me/share/url?url=${u}&text=${t}`} target="_blank" rel="noopener" aria-label="Share on Telegram"><TelegramIcon /></a>
      <button
        type="button"
        aria-label={copied ? 'Link copied' : 'Copy link'}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          } catch {}
        }}
      >
        {copied ? <CheckIcon /> : <LinkIcon size={18} />}
      </button>
      {native && (
        <button type="button" aria-label="More sharing options" onClick={() => navigator.share({ url, title }).catch(() => {})}>
          <ShareIcon size={18} />
        </button>
      )}
    </div>
  )
}

/* ------------------------------------------------------------- Reading progress */
export function ReadingProgress({ target = '.prose' }: { target?: string }) {
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = document.querySelector(target) as HTMLElement | null
    if (!el || !bar.current) return
    let raf = 0
    const update = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const total = r.height - window.innerHeight * 0.6
      const p = Math.min(1, Math.max(0, -r.top / Math.max(total, 1)))
      bar.current!.style.transform = `scaleX(${p})`
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [target])
  return <div ref={bar} className="progress" aria-hidden="true" />
}
