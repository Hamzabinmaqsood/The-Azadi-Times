'use client'

/**
 * "Listen to this article" — reads the story aloud with the device's own voices (Web Speech API):
 * free, no server, works offline. Text is read sentence by sentence (long utterances get cut off in Chrome),
 * the paragraph being read is highlighted, and a mini player stays on screen while it plays.
 * The button only appears when the device has a voice for the page language (Urdu voices: most Android phones).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { memberName, openJoin } from './Members'

/** Listening is a free-account perk (drives sign-ups). Set NEXT_PUBLIC_LISTEN_FOR_EVERYONE=true to open it to all. */
const MEMBERS_ONLY = process.env.NEXT_PUBLIC_LISTEN_FOR_EVERYONE !== 'true'

type Lang = 'en' | 'ur'
const L = {
  en: { listen: 'Listen', title: 'Listen to this article', pause: 'Pause', resume: 'Resume', stop: 'Stop', speed: 'Reading speed', min: 'min listen', player: 'Audio player' },
  ur: { listen: 'سنیے', title: 'یہ خبر سنیے', pause: 'روکیں', resume: 'جاری رکھیں', stop: 'بند کریں', speed: 'رفتار', min: 'منٹ', player: 'آڈیو پلیئر' },
}
const RATES = [1, 1.25, 1.5, 0.75]

interface Chunk { text: string; el?: HTMLElement }

function pickVoice(lang: Lang): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices()
  const want = lang === 'ur' ? /^ur/i : /^en/i
  const list = voices.filter((v) => want.test(v.lang))
  if (!list.length) return null
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural|online|premium|enhanced/i.test(v.name) ? 8 : 0) +
    (/google/i.test(v.name) ? 4 : 0) +
    (lang === 'en' ? (/en[-_](GB|IN|PK)/i.test(v.lang) ? 2 : /en[-_]US/i.test(v.lang) ? 1 : 0) : /ur[-_]PK/i.test(v.lang) ? 2 : 0) +
    (v.localService ? 0 : 1)
  return [...list].sort((a, b) => score(b) - score(a))[0]
}

/** Split text into sentence-sized pieces (≤ ~220 chars) so no single utterance runs too long. */
function sentences(text: string): string[] {
  const parts = text.replace(/\s+/g, ' ').trim().match(/[^.!?۔؟\n]+[.!?۔؟]*["'”’)]*\s*/g) ?? [text]
  const out: string[] = []
  for (const p of parts) {
    const s = p.trim()
    if (!s) continue
    if (s.length <= 220) out.push(s)
    else for (let i = 0; i < s.length; i += 200) {
      const cut = s.slice(i, i + 200)
      out.push(cut)
    }
  }
  return out
}

function collect(root: HTMLElement, intro: string[]): Chunk[] {
  const chunks: Chunk[] = intro.flatMap((t) => sentences(t).map((text) => ({ text })))
  const blocks = root.querySelectorAll<HTMLElement>(':scope .part > p, :scope .part > h2, :scope .part > h3, :scope .part > ul > li, :scope .part > ol > li, :scope .part > blockquote, :scope > p, :scope > h2, :scope > h3')
  blocks.forEach((el) => {
    if (el.closest('.inline-read, .inline-ad, .ad, figure, .wp-block-embed, .twitter-tweet')) return
    const t = el.innerText.trim()
    if (t.length < 2) return
    for (const text of sentences(t)) chunks.push({ text, el })
  })
  return chunks
}

export function ListenButton({ lang = 'en', title, dek, minutes }: { lang?: Lang; title: string; dek?: string; minutes?: number }) {
  const T = L[lang]
  const [ready, setReady] = useState(false)
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [rate, setRate] = useState(1)
  const [pos, setPos] = useState({ i: 0, n: 0 })
  const chunks = useRef<Chunk[]>([])
  const idx = useRef(0)
  const rateRef = useRef(1)
  const voice = useRef<SpeechSynthesisVoice | null>(null)
  const token = useRef(0)

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const check = () => {
      voice.current = pickVoice(lang)
      setReady(!!voice.current)
    }
    check()
    window.speechSynthesis.addEventListener('voiceschanged', check)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', check)
      window.speechSynthesis.cancel()
      document.querySelectorAll('.is-reading').forEach((e) => e.classList.remove('is-reading'))
    }
  }, [lang])

  const mark = (el?: HTMLElement) => {
    document.querySelectorAll('.is-reading').forEach((e) => e !== el && e.classList.remove('is-reading'))
    if (el && !el.classList.contains('is-reading')) {
      el.classList.add('is-reading')
      const r = el.getBoundingClientRect()
      if (r.top < 80 || r.bottom > window.innerHeight - 90) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  const speakFrom = useCallback(
    (i: number) => {
      const synth = window.speechSynthesis
      synth.cancel()
      const my = ++token.current
      const next = (k: number) => {
        if (my !== token.current) return
        if (k >= chunks.current.length) {
          idx.current = 0
          mark(undefined)
          setState('idle')
          setPos({ i: 0, n: chunks.current.length })
          return
        }
        idx.current = k
        const c = chunks.current[k]
        setPos({ i: k, n: chunks.current.length })
        mark(c.el)
        const u = new SpeechSynthesisUtterance(c.text)
        if (voice.current) u.voice = voice.current
        u.lang = voice.current?.lang || (lang === 'ur' ? 'ur-PK' : 'en-GB')
        u.rate = rateRef.current
        u.onend = () => next(k + 1)
        u.onerror = (e) => {
          if (e.error !== 'interrupted' && e.error !== 'canceled') next(k + 1)
        }
        synth.speak(u)
      }
      next(i)
    },
    [lang],
  )

  const play = () => {
    if (state === 'idle') {
      if (MEMBERS_ONLY && !memberName()) return openJoin('listen')
      const roots = [...document.querySelectorAll<HTMLElement>('.prose:not([hidden])')]
      if (!roots.length) return
      chunks.current = roots.flatMap((root, i) => collect(root, i === 0 ? [title, dek ?? ''].filter(Boolean) : []))
      idx.current = 0
    }
    setState('playing')
    speakFrom(idx.current) // pause = cancel + remember position (pause() is unreliable on Android)
  }
  const pause = () => {
    token.current++
    window.speechSynthesis.cancel()
    setState('paused')
  }
  const stop = () => {
    token.current++
    window.speechSynthesis.cancel()
    idx.current = 0
    mark(undefined)
    setState('idle')
  }
  const cycleRate = () => {
    const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length]
    rateRef.current = r
    setRate(r)
    if (state === 'playing') speakFrom(idx.current)
  }

  if (!ready) return null
  const pct = pos.n ? Math.round((pos.i / pos.n) * 100) : 0
  const rateLabel = `${rate}×`

  return (
    <>
      <button type="button" className="listen-btn" onClick={state === 'playing' ? pause : play} aria-label={T.title}>
        <span className="listen-btn__icon" aria-hidden="true">{state === 'playing' ? <PauseIcon /> : <PlayIcon />}</span>
        <span>{state === 'playing' ? T.pause : state === 'paused' ? T.resume : T.listen}</span>
        {minutes && state === 'idle' ? <span className="listen-btn__time">{Math.max(1, Math.round(minutes * 1.3))} {T.min}</span> : null}
      </button>
      {state !== 'idle' && (
        <div className="listen-bar" role="region" aria-label={T.player}>
          <button type="button" className="listen-bar__play" onClick={state === 'playing' ? pause : play} aria-label={state === 'playing' ? T.pause : T.resume}>
            {state === 'playing' ? <PauseIcon /> : <PlayIcon />}
          </button>
          <div className="listen-bar__body">
            <span className="listen-bar__title">{title}</span>
            <span className="listen-bar__track" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
          </div>
          <button type="button" className="listen-bar__rate" dir="ltr" onClick={cycleRate} aria-label={`${T.speed} ${rateLabel}`}>{rateLabel}</button>
          <button type="button" className="listen-bar__stop" onClick={stop} aria-label={T.stop}>
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </div>
      )}
    </>
  )
}

const PlayIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor" /></svg>
)
const PauseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" /><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" /></svg>
)
