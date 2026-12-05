import { NextResponse, type NextRequest } from 'next/server'
import { readSession, SESSION_COOKIE } from '@/lib/auth'
import { botCheck, clientIp, isEmail, rateLimited, sameOrigin } from '@/lib/guard'
import { wpSecure } from '@/lib/wp'

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ message: 'Bad origin' }, { status: 403 })
  if (rateLimited(req, 'comment', 6, 10 * 60_000)) return NextResponse.json({ message: 'You are commenting too quickly. Please wait a few minutes.' }, { status: 429 })
  const b = (await req.json().catch(() => ({}))) as Record<string, string | number>
  if (b.website) return NextResponse.json({ ok: true, message: 'Thanks!' })
  const bot = await botCheck(req, b)
  if (bot) return NextResponse.json({ message: bot }, { status: 400 })
  const content = String(b.content || '').trim()
  const post = Number(b.post)
  if (!post || content.length < 3) return NextResponse.json({ message: 'Please write a comment.' }, { status: 400 })
  if (content.length > 4000) return NextResponse.json({ message: 'Comment is too long.' }, { status: 400 })

  const user = await readSession(req.cookies.get(SESSION_COOKIE)?.value)
  const name = user?.name || String(b.name || '').trim().slice(0, 60)
  const email = user?.email || String(b.email || '').trim()
  if (!user && (name.length < 2 || !isEmail(email))) return NextResponse.json({ message: 'Please enter your name and a valid email.' }, { status: 400 })

  const r = await wpSecure<{ message?: string; status?: string }>('/azadi/v1/comment', {
    post,
    content,
    name,
    email,
    user_id: user?.id || 0,
    parent: Number(b.parent) || 0,
    ip: clientIp(req),
    ua: req.headers.get('user-agent')?.slice(0, 254) || '',
  })
  if (!r.ok) return NextResponse.json({ message: r.data.message || 'Could not post your comment.' }, { status: 400 })
  return NextResponse.json({
    ok: true,
    message: r.data.status === 'approved' ? 'Thanks — your comment is live (refresh to see it).' : 'Thank you — your comment is awaiting moderation.',
  })
}
