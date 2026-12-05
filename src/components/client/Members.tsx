'use client'

/**
 * Reader accounts & Azadi Premium on the (cached, static) pages:
 * who is signed in is read from small cookies after the page loads, never at render time.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

/* ------------------------------------------------------------------ who is reading */

const cookie = (n: string) => {
  if (typeof document === 'undefined') return null
  const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${n}=([^;]+)`))
  return m ? decodeURIComponent(m[1]) : null
}
export const memberName = () => cookie('at_name')
export const isPremium = () => cookie('at_plan') === 'premium'

export function useMember() {
  const [m, setM] = useState<{ ready: boolean; name: string | null; premium: boolean }>({ ready: false, name: null, premium: false })
  useEffect(() => {
    setM({ ready: true, name: memberName(), premium: isPremium() })
    // re-check the plan in the background (bought or expired Premium) — at most every few hours (server decides)
    if (memberName()) {
      fetch('/api/auth/me/', { cache: 'no-store' })
        .then((r) => r.json())
        .then((j: { user?: { plan?: string } | null }) => {
          if (j.user) setM({ ready: true, name: memberName(), premium: j.user.plan === 'premium' })
          if (j.user?.plan === 'premium') document.documentElement.classList.add('ad-free')
        })
        .catch(() => {})
    }
  }, [])
  return m
}

const docLang = (): 'en' | 'ur' => (typeof document !== 'undefined' && document.documentElement.lang === 'ur' ? 'ur' : 'en')
const here = () => (typeof location === 'undefined' ? '/' : location.pathname + location.search)
const joinHref = (next = here()) => `/account/join/?next=${encodeURIComponent(next)}`
const signinHref = (next = here()) => `/account/signin/?next=${encodeURIComponent(next)}`

/** Ask any component to open the "create a free account" sheet. */
export type JoinReason = 'meter' | 'listen' | 'save' | 'premium' | 'comment'
export const openJoin = (reason: JoinReason) => window.dispatchEvent(new CustomEvent('azadi:join', { detail: reason }))

/* ------------------------------------------------------------------ Google sign-in */

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''
type GIS = { accounts: { id: { initialize: (o: Record<string, unknown>) => void; renderButton: (el: HTMLElement, o: Record<string, unknown>) => void; prompt: () => void } } }
let gisP: Promise<GIS | null> | null = null
function loadGis(): Promise<GIS | null> {
  if (!GOOGLE_CLIENT_ID) return Promise.resolve(null)
  if (gisP) return gisP
  gisP = new Promise((resolve) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve((window as unknown as { google?: GIS }).google ?? null)
    s.onerror = () => resolve(null)
    document.head.appendChild(s)
  })
  return gisP
}
let gisReady = false
async function initGis(next: string) {
  const g = await loadGis()
  if (!g) return null
  if (!gisReady) {
    gisReady = true
    g.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      context: 'signup',
      ux_mode: 'popup',
      itp_support: true,
      cancel_on_tap_outside: true,
      callback: async (r: { credential: string }) => {
        const res = await fetch('/api/auth/google/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ credential: r.credential }) })
        const j = (await res.json().catch(() => ({}))) as { ok?: boolean; new?: boolean; message?: string }
        if (j.ok) window.location.assign(j.new ? `/account/?welcome=1&next=${encodeURIComponent(next)}` : next)
        else alert(j.message || 'Google sign-in failed')
      },
    })
  }
  return g
}

/** "Continue with Google" — the quickest way in, and Google-verified (no fake accounts). */
export function GoogleButton({ next, text = 'continue_with', oneTap = false }: { next?: string; text?: 'continue_with' | 'signin_with' | 'signup_with'; oneTap?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !box.current) return
    const el = box.current
    void initGis(next ?? here()).then((g) => {
      if (!g || !el) return
      g.accounts.id.renderButton(el, { type: 'standard', theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text, width: Math.min(360, el.offsetWidth || 320), locale: docLang() })
      if (oneTap) g.accounts.id.prompt()
    })
  }, [next, text, oneTap])
  if (!GOOGLE_CLIENT_ID) return null
  return <div ref={box} className="gbtn" />
}

const FACEBOOK = !!process.env.NEXT_PUBLIC_FACEBOOK_APP_ID

/** "Continue with Facebook" (server redirect flow — no Facebook script on our pages). */
export function FacebookButton({ next }: { next?: string }) {
  const [href, setHref] = useState('/api/auth/facebook/')
  const [lang, setLang] = useState<'en' | 'ur'>('en')
  useEffect(() => {
    setHref(`/api/auth/facebook/?next=${encodeURIComponent(next ?? here())}`)
    setLang(docLang())
  }, [next])
  if (!FACEBOOK) return null
  return (
    <a className="fbbtn" href={href} rel="nofollow">
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.5h-2.8V24C19.6 23.1 24 18.1 24 12.07z" /></svg>
      {lang === 'ur' ? 'فیس بک کے ساتھ جاری رکھیں' : 'Continue with Facebook'}
    </a>
  )
}

/** Google + Facebook buttons with an "or" divider (renders nothing when neither is configured). */
export function SocialLogin({ next, text = 'continue_with', oneTap = false, lang = 'en' }: { next?: string; text?: 'continue_with' | 'signin_with' | 'signup_with'; oneTap?: boolean; lang?: 'en' | 'ur' }) {
  if (!GOOGLE_CLIENT_ID && !FACEBOOK) return null
  return (
    <div className="social">
      <GoogleButton next={next} text={text} oneTap={oneTap} />
      <FacebookButton next={next} />
      <p className="or"><span>{lang === 'ur' ? 'یا' : 'or'}</span></p>
    </div>
  )
}

/* ------------------------------------------------------------------ save for later */

let savedCache: Set<string> | null = null
async function savedPaths(): Promise<Set<string>> {
  if (savedCache) return savedCache
  try {
    const s = sessionStorage.getItem('at_saved')
    if (s) return (savedCache = new Set(JSON.parse(s) as string[]))
  } catch {}
  const j = (await fetch('/api/auth/me/?full=1', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({}))) as { saved?: { path: string }[] }
  savedCache = new Set((j.saved ?? []).map((x) => x.path))
  try {
    sessionStorage.setItem('at_saved', JSON.stringify([...savedCache]))
  } catch {}
  return savedCache
}

const SAVE_L = { en: { save: 'Save', saved: 'Saved', aria: 'Save this story for later' }, ur: { save: 'محفوظ کریں', saved: 'محفوظ ہے', aria: 'یہ خبر بعد کے لیے محفوظ کریں' } }

export function SaveButton({ path, title, image }: { path: string; title: string; image?: string }) {
  const [on, setOn] = useState(false)
  const [lang, setLang] = useState<'en' | 'ur'>('en')
  useEffect(() => {
    setLang(docLang())
    if (memberName()) void savedPaths().then((s) => setOn(s.has(path)))
  }, [path])
  const L = SAVE_L[lang]
  const toggle = async () => {
    if (!memberName()) return openJoin('save')
    const next = !on
    setOn(next)
    const r = await fetch('/api/save/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path, title, image, action: next ? 'add' : 'remove' }) })
    if (!r.ok) return setOn(!next)
    const j = (await r.json()) as { paths?: string[] }
    savedCache = new Set(j.paths ?? [])
    try {
      sessionStorage.setItem('at_saved', JSON.stringify([...savedCache]))
    } catch {}
  }
  return (
    <button type="button" className={`save-btn${on ? ' is-on' : ''}`} onClick={toggle} aria-pressed={on} aria-label={L.aria}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.5L5 21V4.5a1 1 0 0 1 1-1z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
      <span>{on ? L.saved : L.save}</span>
    </button>
  )
}

/* ------------------------------------------------------------------ Premium stories */

const PG = {
  en: {
    badge: 'Azadi Premium',
    anonTitle: 'Keep reading with a free account',
    anonText: (n: number) => (n > 0 ? `This is a Premium story. Create a free Azadi account and read ${n} Premium stories a month — or go Premium for unlimited access.` : 'This is a Premium story for members. Go Premium for unlimited access, no ads and members-only reporting.'),
    join: 'Create free account',
    signin: 'Already a member? Sign in',
    useTitle: 'This is a Premium story',
    useText: (n: number) => `You have ${n} free Premium ${n === 1 ? 'read' : 'reads'} left this month.`,
    use: 'Read it now (uses 1)',
    outTitle: 'You have used this month’s free Premium reads',
    outText: 'Become a member for unlimited Premium stories, an ad-free site and the weekly Kashmir Brief.',
    premium: 'Go Premium',
    loading: 'Unlocking…',
  },
  ur: {
    badge: 'آزادی پریمیم',
    anonTitle: 'مفت اکاؤنٹ بنا کر پڑھنا جاری رکھیں',
    anonText: (n: number) => (n > 0 ? `یہ پریمیم خبر ہے۔ مفت اکاؤنٹ بنائیں اور ہر ماہ ${n} پریمیم خبریں پڑھیں — یا لامحدود رسائی کے لیے پریمیم لیں۔` : 'یہ صرف ممبران کے لیے ہے۔ لامحدود رسائی کے لیے پریمیم لیں۔'),
    join: 'مفت اکاؤنٹ بنائیں',
    signin: 'پہلے سے ممبر ہیں؟ سائن ان کریں',
    useTitle: 'یہ پریمیم خبر ہے',
    useText: (n: number) => `اس ماہ آپ کے پاس ${n} مفت پریمیم خبریں باقی ہیں۔`,
    use: 'ابھی پڑھیں',
    outTitle: 'اس ماہ کی مفت پریمیم خبریں ختم',
    outText: 'لامحدود پریمیم خبروں اور بغیر اشتہار سائٹ کے لیے ممبر بنیں۔',
    premium: 'پریمیم لیں',
    loading: 'کھل رہا ہے…',
  },
}

/** Shown under the teaser of a Premium story; replaces it with the full text for members. */
export function PremiumGate({ postId, freeReads = 3 }: { postId: number; freeReads?: number }) {
  const [lang, setLang] = useState<'en' | 'ur'>('en')
  const [st, setSt] = useState<{ kind: 'checking' | 'anon' | 'use' | 'out' | 'open'; left?: number; html?: string }>({ kind: 'checking' })
  const L = PG[lang]

  const check = useCallback(
    async (use = false) => {
      if (!memberName()) return setSt({ kind: 'anon' })
      const r = await fetch('/api/premium/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: postId, use }) })
      const j = (await r.json().catch(() => ({}))) as { locked?: boolean; html?: string; readsLeft?: number; plan?: string }
      if (!r.ok) return setSt({ kind: 'out', left: 0 })
      if (!j.locked && j.html) {
        const teaser = document.getElementById('premium-teaser')
        if (teaser) teaser.hidden = true
        return setSt({ kind: 'open', html: j.html })
      }
      if (j.plan === 'anon') return setSt({ kind: 'anon' })
      setSt({ kind: (j.readsLeft ?? 0) > 0 ? 'use' : 'out', left: j.readsLeft ?? 0 })
    },
    [postId],
  )
  useEffect(() => {
    setLang(docLang())
    void check(false)
  }, [check])

  if (st.kind === 'open') return <div className="prose premium-body" dangerouslySetInnerHTML={{ __html: st.html! }} />
  return (
    <div className={`paywall${st.kind === 'checking' ? ' is-checking' : ''}`} aria-live="polite">
      <span className="paywall__badge"><Star /> {L.badge}</span>
      {st.kind === 'checking' && <p className="paywall__text">{L.loading}</p>}
      {st.kind === 'anon' && (
        <>
          <h2 className="paywall__title">{L.anonTitle}</h2>
          <p className="paywall__text">{L.anonText(freeReads)}</p>
          <SocialLogin lang={lang} />
          <div className="paywall__actions">
            <a className="btn btn-red" href={joinHref()}>{L.join}</a>
            <a className="btn btn-ghost" href="/membership/">{L.premium}</a>
          </div>
          <p className="paywall__small"><a href={signinHref()}>{L.signin}</a></p>
        </>
      )}
      {st.kind === 'use' && (
        <>
          <h2 className="paywall__title">{L.useTitle}</h2>
          <p className="paywall__text">{L.useText(st.left ?? 0)}</p>
          <div className="paywall__actions">
            <button className="btn btn-red" onClick={() => void check(true)}>{L.use}</button>
            <a className="btn btn-ghost" href="/membership/">{L.premium}</a>
          </div>
        </>
      )}
      {st.kind === 'out' && (
        <>
          <h2 className="paywall__title">{L.outTitle}</h2>
          <p className="paywall__text">{L.outText}</p>
          <div className="paywall__actions">
            <a className="btn btn-red" href="/membership/">{L.premium}</a>
          </div>
        </>
      )}
    </div>
  )
}

const Star = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" /></svg>
)

/* ------------------------------------------------------------------ sign-up nudges */

const NUDGE = {
  en: {
    meter: { title: 'Enjoying The Azadi Times?', text: 'Create your free account — it takes 20 seconds.' },
    listen: { title: 'Listening is free for members', text: 'Create a free account to listen to any story, in English or Urdu.' },
    save: { title: 'Save stories for later', text: 'Create a free account to keep a reading list on all your devices.' },
    premium: { title: 'Read Premium stories free', text: 'Free accounts get Premium stories every month.' },
    comment: { title: 'Join the conversation', text: 'Create a free account to comment.' },
    perks: ['Listen to any article', 'Save stories on every device', '3 Premium stories a month', 'The Daily Briefing newsletter'],
    join: 'Create free account', signin: 'Sign in', later: 'Not now',
    upTitle: 'Read without ads', upText: 'Azadi Premium: an ad-free site, unlimited Premium stories and the weekly Kashmir Brief.', up: 'See membership',
  },
  ur: {
    meter: { title: 'دی آزادی ٹائمز پسند آ رہا ہے؟', text: 'اپنا مفت اکاؤنٹ بنائیں — صرف 20 سیکنڈ۔' },
    listen: { title: 'خبریں سننا ممبرز کے لیے مفت ہے', text: 'مفت اکاؤنٹ بنائیں اور ہر خبر اردو یا انگریزی میں سنیں۔' },
    save: { title: 'خبریں بعد کے لیے محفوظ کریں', text: 'مفت اکاؤنٹ بنائیں اور اپنی ریڈنگ لسٹ ہر ڈیوائس پر رکھیں۔' },
    premium: { title: 'پریمیم خبریں مفت پڑھیں', text: 'مفت اکاؤنٹ پر ہر ماہ پریمیم خبریں۔' },
    comment: { title: 'گفتگو میں شامل ہوں', text: 'تبصرہ کرنے کے لیے مفت اکاؤنٹ بنائیں۔' },
    perks: ['ہر خبر سنیں', 'خبریں محفوظ کریں', 'ہر ماہ 3 پریمیم خبریں', 'روزانہ نیوز لیٹر'],
    join: 'مفت اکاؤنٹ بنائیں', signin: 'سائن ان', later: 'ابھی نہیں',
    upTitle: 'اشتہارات کے بغیر پڑھیں', upText: 'آزادی پریمیم: بغیر اشتہار سائٹ، لامحدود پریمیم خبریں اور ہفتہ وار کشمیر بریف۔', up: 'ممبرشپ دیکھیں',
  },
}

const LS = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v)
    } catch {}
  },
}
const DAY = 86400_000

/**
 * Gentle, dismissible prompts (never a hard wall — search traffic stays happy):
 *  - anonymous readers after their 3rd story in 30 days → free account (then at most once a week)
 *  - free members after 8 stories → Premium (at most every two weeks)
 *  - any "members only" action (listen, save, Premium story) opens it immediately.
 */
export function SignupNudge() {
  const [open, setOpen] = useState<null | JoinReason | 'upgrade'>(null)
  const [lang, setLang] = useState<'en' | 'ur'>('en')
  useEffect(() => {
    setLang(docLang())
    const onJoin = (e: Event) => setOpen((e as CustomEvent<JoinReason>).detail || 'meter')
    window.addEventListener('azadi:join', onJoin)
    // count article reads (only on article pages)
    if (document.querySelector('article.article')) {
      const now = Date.now()
      const reads = (JSON.parse(LS.get('at_reads') || '[]') as number[]).filter((t) => now - t < 30 * DAY)
      reads.push(now)
      LS.set('at_reads', JSON.stringify(reads.slice(-50)))
      const name = memberName()
      const last = Number(LS.get('at_nudge') || 0)
      const t = setTimeout(() => {
        if (!name && reads.length >= 3 && now - last > 7 * DAY) {
          LS.set('at_nudge', String(now))
          setOpen('meter')
        } else if (name && !isPremium() && reads.length >= 8 && now - Number(LS.get('at_upnudge') || 0) > 14 * DAY) {
          LS.set('at_upnudge', String(now))
          setOpen('upgrade')
        }
      }, 12000) // after they have started reading, not on arrival
      return () => {
        clearTimeout(t)
        window.removeEventListener('azadi:join', onJoin)
      }
    }
    return () => window.removeEventListener('azadi:join', onJoin)
  }, [])

  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])

  if (!open) return null
  const L = NUDGE[lang]
  const up = open === 'upgrade'
  const copy = up ? { title: L.upTitle, text: L.upText } : L[open]
  return (
    <div className="nudge" role="dialog" aria-modal="false" aria-labelledby="nudge-title">
      <button type="button" className="nudge__close" aria-label={L.later} onClick={() => setOpen(null)}>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
      <p className="nudge__kicker">{up ? 'Azadi Premium' : lang === 'ur' ? 'مفت آزادی اکاؤنٹ' : 'Free Azadi account'}</p>
      <h2 id="nudge-title" className="nudge__title">{copy.title}</h2>
      <p className="nudge__text">{copy.text}</p>
      {up ? (
        <div className="nudge__actions">
          <a className="btn btn-red" href="/membership/">{L.up}</a>
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(null)}>{L.later}</button>
        </div>
      ) : (
        <>
          <ul className="nudge__perks">
            {L.perks.map((p) => (
              <li key={p}><Check /> {p}</li>
            ))}
          </ul>
          <SocialLogin lang={lang} />
          <div className="nudge__actions">
            <a className="btn btn-red" href={joinHref()}>{L.join}</a>
            <a className="btn btn-ghost" href={signinHref()}>{L.signin}</a>
          </div>
        </>
      )}
    </div>
  )
}

const Check = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
