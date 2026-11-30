import { type NextRequest } from 'next/server'
import { WP_URL } from '@/config/site'
import { rewriteOrigins } from '@/lib/html'

/**
 * Serves WordPress/Rank Math sitemaps and RSS feeds from the new domain,
 * with every URL inside rewritten to the front end. (Routed here by src/proxy.ts.)
 */
export async function GET(req: NextRequest) {
  const path = req.headers.get('x-wp-path') || req.nextUrl.searchParams.get('path') || '/'
  if (!/^\/[\w\-./]*$/.test(path) || path.includes('..')) return new Response('Bad path', { status: 400 })
  const upstream = await fetch(`${WP_URL}${path}`, {
    headers: { 'User-Agent': 'AzadiTimes-Frontend/1.0', 'X-Azadi-Probe': '1' },
    next: { revalidate: 600, tags: ['wp', 'wp:lists'] },
  })
  if (!upstream.ok) return new Response('Not found', { status: upstream.status === 404 ? 404 : 502 })
  const type = upstream.headers.get('content-type') || 'application/xml; charset=UTF-8'
  const body = rewriteOrigins(await upstream.text())
  return new Response(body, {
    headers: { 'Content-Type': type, 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600', 'X-Robots-Tag': 'noindex, follow' },
  })
}
