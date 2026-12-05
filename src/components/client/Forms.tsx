'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'

type Status = { kind: 'idle' | 'busy' | 'ok' | 'err'; msg?: string }

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, data: data as { message?: string; ok?: boolean } }
}

const NL = {
  en: { email: 'Email address', ph: 'Your email address', btn: 'Sign up free', busy: 'Signing up…', ok: 'Almost done — check your inbox to confirm.', err: 'Something went wrong. Please try again.' },
  ur: { email: 'ای میل', ph: 'آپ کا ای میل ایڈریس', btn: 'مفت سائن اپ', busy: 'سائن اپ ہو رہا ہے…', ok: 'تقریباً مکمل — تصدیق کے لیے اپنا ان باکس دیکھیں۔', err: 'کچھ غلط ہو گیا، دوبارہ کوشش کریں۔' },
}

export function NewsletterForm({ source = 'site', dark = false, buttonLabel, lang = 'en' }: { source?: string; dark?: boolean; buttonLabel?: string; lang?: 'en' | 'ur' }) {
  const L = NL[lang]
  const [s, setS] = useState<Status>({ kind: 'idle' })
  const id = `nl-${source}`
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setS({ kind: 'busy' })
    const r = await post('/api/newsletter/', { email: f.get('email'), website: f.get('website'), source })
    setS(r.ok ? { kind: 'ok', msg: lang === 'ur' ? L.ok : r.data.message || L.ok } : { kind: 'err', msg: lang === 'ur' ? L.err : r.data.message || L.err })
  }
  if (s.kind === 'ok') return <p className="form-msg form-msg--ok" role="status">{s.msg}</p>
  return (
    <form onSubmit={onSubmit} noValidate={false}>
      <div className="signup-row">
        <label htmlFor={id} className="sr-only">{L.email}</label>
        <input id={id} name="email" type="email" required autoComplete="email" placeholder={L.ph} className="input" dir="auto" />
        <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
        <button className={`btn ${dark ? 'btn-light' : 'btn-red'}`} disabled={s.kind === 'busy'}>
          {s.kind === 'busy' ? L.busy : buttonLabel ?? L.btn}
        </button>
      </div>
      {s.kind === 'err' && <p className="form-msg form-msg--err" role="alert" style={{ marginTop: 10 }}>{s.msg}</p>}
    </form>
  )
}

export function AuthForm({ mode, next = '/account/' }: { mode: 'signin' | 'join'; next?: string }) {
  const router = useRouter()
  const [s, setS] = useState<Status>({ kind: 'idle' })
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget))
    setS({ kind: 'busy' })
    const r = await post(`/api/auth/${mode === 'join' ? 'register' : 'login'}/`, f)
    if (r.ok) {
      router.push(next)
      router.refresh()
    } else setS({ kind: 'err', msg: r.data.message || 'Something went wrong. Please try again.' })
  }
  return (
    <form onSubmit={onSubmit}>
      {mode === 'join' && (
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input id="name" name="name" className="input" required autoComplete="name" maxLength={80} />
        </div>
      )}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="input" required autoComplete="email" />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" className="input" required minLength={mode === 'join' ? 8 : 1} autoComplete={mode === 'join' ? 'new-password' : 'current-password'} />
      </div>
      {mode === 'join' && (
        <label className="check">
          <input type="checkbox" name="newsletter" value="1" defaultChecked />
          <span>Send me The Azadi Times Daily Briefing (free, unsubscribe anytime)</span>
        </label>
      )}
      <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      {s.kind === 'err' && <p className="form-msg form-msg--err" role="alert">{s.msg}</p>}
      <button className="btn btn-red" disabled={s.kind === 'busy'} style={{ width: '100%' }}>
        {s.kind === 'busy' ? 'Please wait…' : mode === 'join' ? 'Create free account' : 'Sign in'}
      </button>
    </form>
  )
}

export function SignOutButton() {
  const router = useRouter()
  return (
    <button
      className="btn btn-ghost"
      onClick={async () => {
        await fetch('/api/auth/logout/', { method: 'POST' })
        router.push('/')
        router.refresh()
      }}
    >
      Sign out
    </button>
  )
}

export function CommentForm({ postId, signedInName }: { postId: number; signedInName?: string | null }) {
  const [s, setS] = useState<Status>({ kind: 'idle' })
  const [name, setName] = useState<string | null>(signedInName ?? null)
  // pages are cached for everyone; read the reader's name cookie after hydration
  useEffect(() => {
    const m = document.cookie.match(/(?:^|;\s*)at_name=([^;]+)/)
    if (m) setName(decodeURIComponent(m[1]))
  }, [])
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = Object.fromEntries(new FormData(form))
    setS({ kind: 'busy' })
    const r = await post('/api/comments/', { ...f, post: postId })
    if (r.ok) {
      form.reset()
      setS({ kind: 'ok', msg: r.data.message || 'Thank you — your comment is awaiting moderation.' })
    } else setS({ kind: 'err', msg: r.data.message || 'Could not post your comment.' })
  }
  return (
    <form className="comment-form" onSubmit={onSubmit}>
      <strong>{name ? `Commenting as ${name}` : 'Join the conversation'}</strong>
      {!name && (
        <div className="comment-form__row">
          <div className="field">
            <label htmlFor="c-name">Name</label>
            <input id="c-name" name="name" className="input" required maxLength={60} autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="c-email">Email (not published)</label>
            <input id="c-email" name="email" type="email" className="input" required autoComplete="email" />
          </div>
        </div>
      )}
      <div className="field">
        <label htmlFor="c-body">Comment</label>
        <textarea id="c-body" name="content" className="input" required minLength={3} maxLength={4000} />
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      {s.kind === 'ok' && <p className="form-msg form-msg--ok" role="status">{s.msg}</p>}
      {s.kind === 'err' && <p className="form-msg form-msg--err" role="alert">{s.msg}</p>}
      <div>
        <button className="btn btn-red" disabled={s.kind === 'busy'}>{s.kind === 'busy' ? 'Posting…' : 'Post comment'}</button>
      </div>
      <p className="meta">Comments are moderated. Please keep it civil and on topic.</p>
    </form>
  )
}
