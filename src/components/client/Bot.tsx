'use client'

/**
 * Bot protection for every public form: a hidden honeypot, the time the form was shown (bots submit instantly)
 * and Cloudflare Turnstile — loaded only when the reader starts typing, usually invisible.
 * Usage: <BotFields /> inside the <form>, then `await botFields(form)` when submitting.
 */
import { useEffect, useRef } from 'react'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ''
type TS = { render: (el: HTMLElement, o: Record<string, unknown>) => string; getResponse: (id?: string) => string | undefined; execute: (el: HTMLElement | string) => void; reset: (id?: string) => void }
let scriptP: Promise<TS | null> | null = null
function loadTurnstile(): Promise<TS | null> {
  if (!SITE_KEY) return Promise.resolve(null)
  if (scriptP) return scriptP
  scriptP = new Promise((resolve) => {
    const w = window as unknown as { turnstile?: TS; __tsReady?: () => void }
    if (w.turnstile) return resolve(w.turnstile)
    w.__tsReady = () => resolve(w.turnstile ?? null)
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__tsReady'
    s.async = true
    s.onerror = () => resolve(null)
    document.head.appendChild(s)
  })
  return scriptP
}

export function BotFields({ eager = false }: { eager?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const ts = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ts.current) ts.current.value = String(Date.now())
    const el = box.current
    const form = el?.closest('form')
    if (!el || !form || !SITE_KEY) return
    let done = false
    const start = async () => {
      if (done) return
      done = true
      const t = await loadTurnstile()
      if (!t || el.dataset.widget) return
      el.dataset.widget = t.render(el, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only', // invisible unless Cloudflare needs the reader to click
        size: 'flexible',
        theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
        language: document.documentElement.lang === 'ur' ? 'ur' : 'auto',
        'refresh-expired': 'auto',
      })
    }
    if (eager) void start()
    form.addEventListener('focusin', start, { once: true })
    form.addEventListener('pointerdown', start, { once: true })
    return () => {
      form.removeEventListener('focusin', start)
      form.removeEventListener('pointerdown', start)
    }
  }, [eager])
  return (
    <>
      <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      <input ref={ts} name="ts" type="hidden" defaultValue="" />
      {SITE_KEY ? <div ref={box} className="turnstile" /> : null}
    </>
  )
}

/** Collects the bot-check values of a form, waiting a few seconds for Turnstile if it is still working. */
export async function botFields(form: HTMLFormElement): Promise<Record<string, string>> {
  const get = () => (form.querySelector('input[name="cf-turnstile-response"]') as HTMLInputElement | null)?.value || ''
  if (SITE_KEY) {
    for (let i = 0; i < 40 && !get(); i++) await new Promise((r) => setTimeout(r, 150))
  }
  return {
    website: (form.querySelector('input[name="website"]') as HTMLInputElement | null)?.value || '',
    ts: (form.querySelector('input[name="ts"]') as HTMLInputElement | null)?.value || '',
    'cf-turnstile-response': get(),
  }
}
