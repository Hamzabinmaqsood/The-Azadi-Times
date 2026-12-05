/** Save / unsave a story to the reader's account (works for both editions). */
import { NextResponse, type NextRequest } from 'next/server'
import { readSession, SESSION_COOKIE, type SavedStory } from '@/lib/auth'
import { rateLimited, sameOrigin } from '@/lib/guard'
import { wpSecure } from '@/lib/wp'

export async function POST(req: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' }
  if (!sameOrigin(req)) return NextResponse.json({ message: 'Bad origin' }, { status: 403, headers })
  if (rateLimited(req, 'save', 60, 10 * 60_000)) return NextResponse.json({ message: 'Too many requests' }, { status: 429, headers })
  const s = await readSession(req.cookies.get(SESSION_COOKIE)?.value)
  if (!s) return NextResponse.json({ message: 'Sign in to save stories' }, { status: 401, headers })
  const b = (await req.json().catch(() => ({}))) as { path?: string; title?: string; image?: string; action?: string }
  const path = String(b.path || '')
  if (!path.startsWith('/')) return NextResponse.json({ message: 'Bad story' }, { status: 400, headers })
  const r = await wpSecure<{ saved?: SavedStory[] }>('/azadi/v1/save', { user_id: s.id, path, title: String(b.title || '').slice(0, 300), image: String(b.image || '').slice(0, 500), action: b.action === 'remove' ? 'remove' : 'add' })
  if (!r.ok) return NextResponse.json({ message: 'Could not save' }, { status: 500, headers })
  return NextResponse.json({ ok: true, paths: (r.data.saved ?? []).map((x) => x.path) }, { headers })
}
