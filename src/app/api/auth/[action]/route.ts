import { NextResponse, type NextRequest } from 'next/server'
import { clearSession, createSession, readSession, SESSION_COOKIE, type SessionUser } from '@/lib/auth'
import { isEmail, rateLimited, sameOrigin } from '@/lib/guard'
import { wpSecure } from '@/lib/wp'

type Ctx = { params: Promise<{ action: string }> }
type WpUserResponse = { message?: string; user?: SessionUser }

export async function POST(req: NextRequest, { params }: Ctx) {
  const { action } = await params
  if (!sameOrigin(req)) return NextResponse.json({ message: 'Bad origin' }, { status: 403 })

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true })
    clearSession(res)
    return res
  }

  const b = (await req.json().catch(() => ({}))) as Record<string, string>
  if (b.website) return NextResponse.json({ message: 'Error' }, { status: 400 })
  const email = (b.email || '').trim().toLowerCase()
  const password = b.password || ''

  if (action === 'login') {
    if (rateLimited(req, 'login', 8, 15 * 60_000)) return NextResponse.json({ message: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 })
    if (!email || !password) return NextResponse.json({ message: 'Enter your email and password.' }, { status: 400 })
    const r = await wpSecure<WpUserResponse>('/azadi/v1/login', { login: email, password })
    if (!r.ok || !r.data.user) return NextResponse.json({ message: 'Incorrect email or password.' }, { status: 401 })
    const res = NextResponse.json({ ok: true })
    await createSession(res, r.data.user)
    return res
  }

  if (action === 'register') {
    if (rateLimited(req, 'register', 4, 60 * 60_000)) return NextResponse.json({ message: 'Too many sign-ups from this network. Try later.' }, { status: 429 })
    const name = (b.name || '').trim().slice(0, 80)
    if (name.length < 2) return NextResponse.json({ message: 'Please enter your name.' }, { status: 400 })
    if (!isEmail(email)) return NextResponse.json({ message: 'Please enter a valid email.' }, { status: 400 })
    if (password.length < 8) return NextResponse.json({ message: 'Password must be at least 8 characters.' }, { status: 400 })
    const r = await wpSecure<WpUserResponse>('/azadi/v1/register', { name, email, password, newsletter: b.newsletter === '1' })
    if (!r.ok || !r.data.user) return NextResponse.json({ message: r.data.message || 'Could not create your account.' }, { status: r.status || 400 })
    const res = NextResponse.json({ ok: true })
    await createSession(res, r.data.user)
    return res
  }

  return NextResponse.json({ message: 'Not found' }, { status: 404 })
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const { action } = await params
  if (action !== 'me') return NextResponse.json({ message: 'Not found' }, { status: 404 })
  const user = await readSession(req.cookies.get(SESSION_COOKIE)?.value)
  return NextResponse.json({ user }, { headers: { 'Cache-Control': 'private, no-store' } })
}
