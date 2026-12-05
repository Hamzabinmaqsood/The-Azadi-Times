import { NextResponse, type NextRequest } from 'next/server'
import { botCheck, isDisposable, isEmail, rateLimited, sameOrigin } from '@/lib/guard'
import { wpSecure } from '@/lib/wp'

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ message: 'Bad origin' }, { status: 403 })
  if (rateLimited(req, 'nl', 5, 60 * 60_000)) return NextResponse.json({ message: 'Too many attempts. Please try again later.' }, { status: 429 })
  const b = (await req.json().catch(() => ({}))) as { email?: string; website?: string; source?: string; name?: string; ts?: string }
  if (b.website) return NextResponse.json({ ok: true, message: 'Thanks!' }) // honeypot
  const bot = await botCheck(req, b)
  if (bot) return NextResponse.json({ message: bot }, { status: 400 })
  const email = (b.email || '').trim().toLowerCase()
  if (!isEmail(email) || isDisposable(email)) return NextResponse.json({ message: 'Please enter a valid email address.' }, { status: 400 })
  const r = await wpSecure<{ message?: string }>('/azadi/v1/subscribe', { email, name: b.name, source: String(b.source || 'site').slice(0, 40) })
  if (!r.ok) return NextResponse.json({ message: r.data.message || 'We could not sign you up right now. Please try again.' }, { status: r.status === 501 ? 503 : 400 })
  return NextResponse.json({ ok: true, message: r.data.message || 'You’re in! Please check your inbox to confirm your subscription.' })
}
