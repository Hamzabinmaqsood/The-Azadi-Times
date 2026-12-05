/** Unlocks the full text of an Azadi Premium story for members (and free accounts using a monthly Premium read). */
import { NextResponse, type NextRequest } from 'next/server'
import { readSession, SESSION_COOKIE } from '@/lib/auth'
import { rateLimited, sameOrigin } from '@/lib/guard'
import { transformContent } from '@/lib/html'
import { wpSecure } from '@/lib/wp'

type R = { locked?: boolean; plan?: string; reads_left?: number; html?: string; message?: string }

export async function POST(req: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' }
  if (!sameOrigin(req)) return NextResponse.json({ message: 'Bad origin' }, { status: 403, headers })
  if (rateLimited(req, 'premium', 60, 10 * 60_000)) return NextResponse.json({ message: 'Too many requests' }, { status: 429, headers })
  const b = (await req.json().catch(() => ({}))) as { id?: number; use?: boolean }
  const id = Number(b.id)
  if (!id) return NextResponse.json({ message: 'Missing story' }, { status: 400, headers })
  const s = await readSession(req.cookies.get(SESSION_COOKIE)?.value)
  if (!s) return NextResponse.json({ locked: true, plan: 'anon', readsLeft: 0 }, { headers })
  const r = await wpSecure<R>('/azadi/v1/premium-content', { user_id: s.id, post_id: id, use_allowance: !!b.use })
  if (!r.ok) return NextResponse.json({ message: r.data.message || 'Could not load the story.' }, { status: r.status || 500, headers })
  return NextResponse.json({ locked: !!r.data.locked, plan: r.data.plan, readsLeft: r.data.reads_left ?? 0, html: r.data.html ? transformContent(r.data.html) : undefined }, { headers })
}
