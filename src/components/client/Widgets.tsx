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
let scriptPromise: Promise<void> | null = null
function loadAdsense() {
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve) => {
    const s = document.createElement('script')
    s.async = true
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`
    s.crossOrigin = 'anonymous'
    s.onload = () => resolve()
    s.onerror = () => resolve()
    document.head.appendChild(s)
  })
  return scriptPromise
}

/**
 * Google Auto ads: when only the publisher ID is set (no ad-unit IDs), load AdSense once,
 * after the page has finished loading, and let Google place ads automatically.
 */
export function AutoAds() {
  useEffect(() => {
    if (!AD_CLIENT || SLOTS.leader || SLOTS.rect || SLOTS.inline) return
    const start = () => void loadAdsense()
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback
    const run = () => (idle ? idle(start, { timeout: 4000 }) : setTimeout(start, 2500))
    if (document.readyState === 'complete') run()
    else window.addEventListener('load', run, { once: true })
  }, [])
  return null
}

export function AdSlot({ kind = 'leader', className = '' }: { kind?: 'leader' | 'rect' | 'inline'; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const slot = SLOTS[kind]
  const cls = `ad ${kind === 'rect' ? 'ad--rect' : 'ad--leader'} ${className}`
  useEffect(() => {
    if (!AD_CLIENT || !slot || !ref.current) return
    const el = ref.current
    const io = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        await loadAdsense()
        try {
          ;((window as unknown as { adsbygoogle: unknown[] }).adsbygoogle ||= []).push({})
        } catch {}
      },
      { rootMargin: '600px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [slot])

  if (!AD_CLIENT || !slot) {
    return SHOW_PLACEHOLDERS ? <div className={`${cls} ad--placeholder`} aria-hidden="true">Ad space · {kind === 'rect' ? '300×250' : '970×90 / 336×280'}</div> : null
  }
  return (
    <div ref={ref} className={cls}>
      <ins className="adsbygoogle" style={{ display: 'block', width: '100%' }} data-ad-client={AD_CLIENT} data-ad-slot={slot} data-ad-format={kind === 'inline' ? 'fluid' : 'auto'} data-ad-layout={kind === 'inline' ? 'in-article' : undefined} data-full-width-responsive="true" />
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
