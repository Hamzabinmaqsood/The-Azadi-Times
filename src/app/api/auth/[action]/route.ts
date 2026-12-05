import { NextResponse, type NextRequest } from 'next/server'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { clearSession, createSession, fetchMe, fromWp, PLAN_RECHECK, readSession, SESSION_COOKIE, type WpUser } from '@/lib/auth'
import { botCheck, isDisposable, isEmail, rateLimited, sameOrigin } from '@/lib/guard'
import { wpSecure } from '@/lib/wp'

type Ctx = { params: Promise<{ action: string }> }
type WpUserResponse = { message?: string; user?: WpUser; new?: boolean }

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))

const ok = async (u: WpUser, extra: Record<string, unknown> = {}) => {
  const user = fromWp(u)
  const res = NextResponse.json({ ok: true, user: { name: user.name, plan: user.plan }, ...extra })
  await createSession(res, user)
  return res
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { action } = await params
  if (!sameOrigin(req)) return NextResponse.json({ message: 'Bad origin' }, { status: 403 })

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true })
    clearSession(res)
    return res
  }

  const b = (await req.json().catch(() => ({}))) as Record<string, string>

  /* Sign in with Google — one tap, verified email, no password: the best defence against fake sign-ups */
  if (action === 'google') {
    if (!GOOGLE_CLIENT_ID) return NextResponse.json({ message: 'Google sign-in is not set up.' }, { status: 404 })
    if (rateLimited(req, 'google', 20, 15 * 60_000)) return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 })
    try {
      const { payload } = await jwtVerify(String(b.credential || ''), googleKeys, { issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: GOOGLE_CLIENT_ID })
      if (!payload.email || payload.email_verified === false) throw new Error('unverified')
      const r = await wpSecure<WpUserResponse>('/azadi/v1/google-login', { email: payload.email, name: payload.name, picture: payload.picture, sub: payload.sub, newsletter: b.newsletter !== '0' })
      if (!r.ok || !r.data.user) return NextResponse.json({ message: r.data.message || 'Could not sign you in.' }, { status: 400 })
      return ok(r.data.user, { new: !!r.data.new })
    } catch {
      return NextResponse.json({ message: 'Google sign-in failed. Please try again.' }, { status: 401 })
    }
  }

  const bot = await botCheck(req, b, action === 'login' ? 800 : 2500) // password managers sign in fast
  if (bot) return NextResponse.json({ message: bot }, { status: 400 })
  const email = (b.email || '').trim().toLowerCase()
  const password = b.password || ''

  if (action === 'login') {
    if (rateLimited(req, 'login', 8, 15 * 60_000)) return NextResponse.json({ message: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 })
    if (!email || !password) return NextResponse.json({ message: 'Enter your email and password.' }, { status: 400 })
    const r = await wpSecure<WpUserResponse>('/azadi/v1/login', { login: email, password })
    if (!r.ok || !r.data.user) return NextResponse.json({ message: 'Incorrect email or password.' }, { status: 401 })
    return ok(r.data.user)
  }

  if (action === 'register') {
    if (rateLimited(req, 'register', 4, 60 * 60_000)) return NextResponse.json({ message: 'Too many sign-ups from this network. Try later.' }, { status: 429 })
    const name = (b.name || '').trim().slice(0, 80)
    if (name.length < 2 || /https?:|www\.|<|>/i.test(name)) return NextResponse.json({ message: 'Please enter your name.' }, { status: 400 })
    if (!isEmail(email)) return NextResponse.json({ message: 'Please enter a valid email.' }, { status: 400 })
    if (isDisposable(email)) return NextResponse.json({ message: 'Please use your regular email address (temporary inboxes are not accepted).' }, { status: 400 })
    if (password.length < 8) return NextResponse.json({ message: 'Password must be at least 8 characters.' }, { status: 400 })
    const r = await wpSecure<WpUserResponse>('/azadi/v1/register', { name, email, password, newsletter: b.newsletter === '1' })
    if (!r.ok || !r.data.user) return NextResponse.json({ message: r.data.message || 'Could not create your account.' }, { status: r.status || 400 })
    return ok(r.data.user, { new: true })
  }

  return NextResponse.json({ message: 'Not found' }, { status: 404 })
}

/** Current reader: refreshes plan (bought / expired Premium), saved stories and Premium reads left. */
export async function GET(req: NextRequest, { params }: Ctx) {
  const { action } = await params
  if (action !== 'me') return NextResponse.json({ message: 'Not found' }, { status: 404 })
  const headers = { 'Cache-Control': 'private, no-store' }
  const s = await readSession(req.cookies.get(SESSION_COOKIE)?.value)
  if (!s) return NextResponse.json({ user: null }, { headers })
  const full = req.nextUrl.searchParams.get('full') === '1'
  const stale = Date.now() / 1000 - s.checkedAt > PLAN_RECHECK
  if (!full && !stale) return NextResponse.json({ user: { name: s.name, plan: s.plan, planExpires: s.planExpires } }, { headers })
  const me = await fetchMe(s.id).catch(() => null)
  if (!me?.user) return NextResponse.json({ user: { name: s.name, plan: s.plan, planExpires: s.planExpires } }, { headers })
  const u = fromWp(me.user)
  const res = NextResponse.json({ user: { name: u.name, email: u.email, avatar: u.avatar, plan: u.plan, planExpires: u.planExpires }, saved: me.saved ?? [], readsLeft: me.reads_left ?? 0 }, { headers })
  await createSession(res, u)
  return res
}
