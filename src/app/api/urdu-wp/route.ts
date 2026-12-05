/**
 * The Urdu edition (a separate WordPress install at cms.azaditimes.com/urdu) shown at azaditimes.com/urdu.
 * News pages (home, articles, categories, tags, search) are rendered by the new front end (app/(ur)/urdu).
 * Everything else under /urdu — Elementor pages and tools (typing test, horoscopes), feeds, AIOSEO sitemaps,
 * author archives, wp-json — is passed through to WordPress here (src/proxy.ts sends it), with links,
 * canonicals and redirects rewritten to azaditimes.com so every old address keeps working.
 */
import { type NextRequest } from 'next/server'
import { WP_URL } from '@/config/site'
import { rewriteOrigins } from '@/lib/html'
import { clientIp } from '@/lib/guard'

export const dynamic = 'force-dynamic'

const TEXTUAL = /^(text\/|application\/(xml|rss\+xml|atom\+xml|xhtml\+xml|json|ld\+json|javascript|x-javascript))/i
const PASS_REQ = ['accept', 'accept-language', 'content-type', 'user-agent', 'cookie', 'if-none-match', 'if-modified-since', 'range']
const PASS_RES = ['content-type', 'cache-control', 'etag', 'last-modified', 'expires', 'content-disposition', 'link', 'x-robots-tag', 'accept-ranges', 'content-range']

async function forward(req: NextRequest): Promise<Response> {
  // the original address (/urdu/…) arrives in x-wp-path from src/proxy.ts
  const wpPath = req.headers.get('x-wp-path') || '/urdu/'
  if (!wpPath.startsWith('/urdu')) return new Response('Not found', { status: 404 })
  const target = `${WP_URL}${wpPath}`
  const headers = new Headers()
  for (const h of PASS_REQ) {
    const v = req.headers.get(h)
    if (v) headers.set(h, v)
  }
  headers.set('x-forwarded-for', clientIp(req))
  headers.set('x-azadi-probe', '1') // never let WordPress bounce this request back to the front end

  let upstream: Response
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer(),
      redirect: 'manual',
      cache: 'no-store',
    })
  } catch {
    return new Response('The Urdu edition is temporarily unavailable.', { status: 502 })
  }

  const out = new Headers()
  for (const h of PASS_RES) {
    const v = upstream.headers.get(h)
    if (v) out.set(h, v)
  }
  const loc = upstream.headers.get('location')
  if (loc) out.set('location', rewriteOrigins(new URL(loc, WP_URL).toString()))
  // cookies (comments, logged-in editors) must belong to azaditimes.com
  for (const c of upstream.headers.getSetCookie?.() ?? []) out.append('set-cookie', c.replace(/;\s*domain=[^;]+/i, ''))

  const type = upstream.headers.get('content-type') || ''
  if (req.method !== 'HEAD' && TEXTUAL.test(type) && upstream.status !== 304) {
    const body = rewriteOrigins(await upstream.text())
    return new Response(body, { status: upstream.status, headers: out })
  }
  return new Response(req.method === 'HEAD' ? null : upstream.body, { status: upstream.status, headers: out })
}

export const GET = forward
export const HEAD = forward
export const POST = forward
