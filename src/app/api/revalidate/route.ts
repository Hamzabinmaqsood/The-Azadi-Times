import { NextResponse, type NextRequest } from 'next/server'
import { revalidatePath, revalidateTag } from 'next/cache'
import { timingSafeEqual } from 'node:crypto'

/**
 * Called by the WordPress companion plugin whenever something is published/updated/deleted.
 * POST { secret, type: 'post'|'page'|'term'|'comment'|'all', id?, path?, slug? }
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { secret?: string; type?: string; id?: number; path?: string; slug?: string }
  const expected = process.env.REVALIDATE_SECRET || ''
  const given = body.secret || req.headers.get('x-revalidate-secret') || ''
  if (!expected || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return NextResponse.json({ ok: false, message: 'Invalid secret' }, { status: 401 })
  }
  const done: string[] = []
  const tag = (t: string, immediate = false) => {
    revalidateTag(t, immediate ? { expire: 0 } : 'max')
    done.push(t)
  }
  switch (body.type) {
    case 'post':
      tag('wp:lists') // homepage, sections, tags, latest
      if (body.slug) tag(`wp:slug:${body.slug}`, true) // the article itself: fresh on the very next visit
      tag('wp:seo')
      break
    case 'page':
      tag('wp:pages', true)
      tag('wp:seo')
      break
    case 'term':
      tag('wp:terms', true)
      tag('wp:lists')
      break
    case 'comment':
      if (body.id) tag(`wp:comments:${body.id}`, true)
      break
    default:
      tag('wp', true)
  }
  if (body.path?.startsWith('/')) {
    revalidatePath(body.path)
    done.push(body.path)
  }
  return NextResponse.json({ ok: true, revalidated: done, at: new Date().toISOString() })
}
