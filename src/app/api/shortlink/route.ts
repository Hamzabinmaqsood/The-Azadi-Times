import { NextResponse, type NextRequest } from 'next/server'
import { getPostById } from '@/lib/wp'

/** Old WordPress short links: /?p=12345 → canonical article URL */
export async function GET(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get('p'))
  const post = id ? await getPostById(id) : null
  return NextResponse.redirect(new URL(post ? post.path : '/', req.url), post ? 301 : 302)
}
