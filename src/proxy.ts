import { NextResponse, type NextRequest } from 'next/server'

/**
 * Legacy WordPress URL handling, before routing:
 *  - Rank Math sitemaps + RSS feeds  → served from WordPress with URLs rewritten (/api/wp-proxy)
 *  - /?s=term                         → /search/?q=term
 *  - /?p=123 short links              → canonical article (/api/shortlink)
 *  - /amp/ suffixes                   → canonical page
 */
const SITEMAP = /^\/(sitemap_index\.xml|[a-z0-9_-]+-sitemap\d*\.xml|main-sitemap\.xsl|sitemap\.xml|wp-sitemap[\w-]*\.xml)$/i
const FEED = /\/feed\/?$|\/feed\/(rss2?|atom|rdf)\/?$/i

function toWp(req: NextRequest, wpPath: string) {
  const url = req.nextUrl.clone()
  url.pathname = '/api/wp-proxy/'
  url.search = `?path=${encodeURIComponent(wpPath)}`
  const headers = new Headers(req.headers)
  headers.set('x-wp-path', wpPath)
  return NextResponse.rewrite(url, { request: { headers } })
}

/** Urdu edition: pages the new front end renders. Everything else under /urdu is served from the Urdu WordPress. */
const UR_NEW = /^\/urdu\/(?:\d+\/?|(?:category|tag)\/.+|latest\/.*|latest|search\/?|page\/\d+\/?)?$/
function toUrduWp(req: NextRequest) {
  const url = req.nextUrl.clone()
  url.pathname = '/api/urdu-wp/'
  url.search = ''
  const headers = new Headers(req.headers)
  headers.set('x-wp-path', req.nextUrl.pathname + req.nextUrl.search)
  return NextResponse.rewrite(url, { request: { headers } })
}

const SITE = (() => {
  try {
    return new URL(process.env.SITE_URL || 'https://azaditimes.com')
  } catch {
    return new URL('https://azaditimes.com')
  }
})()
const LIVE = process.env.SITE_INDEXABLE !== 'false'

export function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl

  // One public address: www.azaditimes.com and the temporary Hostinger address → azaditimes.com
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').split(':')[0].toLowerCase()
  if (LIVE && host && host !== SITE.hostname && (host === `www.${SITE.hostname}` || host.endsWith('.hostingersite.com'))) {
    return NextResponse.redirect(new URL(pathname + req.nextUrl.search, SITE.origin), 301)
  }

  if (pathname === '/urdu' || pathname.startsWith('/urdu/')) {
    if (pathname === '/urdu') return NextResponse.redirect(new URL('/urdu/', req.url), 301)
    const s = searchParams.get('s')
    if (pathname === '/urdu/' && s !== null) return NextResponse.redirect(new URL(`/urdu/search/?q=${encodeURIComponent(s)}`, req.url), 301)
    // ?p=123, ?amp, previews, feeds, AIOSEO sitemaps, Elementor pages… → WordPress
    if (!UR_NEW.test(pathname) || FEED.test(pathname) || searchParams.has('p') || searchParams.has('page_id') || searchParams.has('preview') || searchParams.has('amp')) return toUrduWp(req)
    return NextResponse.next()
  }

  if (SITEMAP.test(pathname)) return toWp(req, pathname === '/sitemap.xml' ? '/sitemap_index.xml' : pathname)
  if (FEED.test(pathname)) return toWp(req, pathname.endsWith('/') ? pathname : `${pathname}/`)

  if (pathname === '/') {
    const s = searchParams.get('s')
    if (s !== null) return NextResponse.redirect(new URL(`/search/?q=${encodeURIComponent(s)}`, req.url), 301)
    const p = searchParams.get('p')
    if (p && /^\d+$/.test(p)) {
      const url = req.nextUrl.clone()
      url.pathname = '/api/shortlink/'
      return NextResponse.rewrite(url) // keeps ?p=
    }
  }

  // /some/article/amp/ or ?amp → canonical
  if (/\/amp\/?$/.test(pathname) && pathname.length > 5) {
    return NextResponse.redirect(new URL(pathname.replace(/amp\/?$/, ''), req.url), 301)
  }
  if (searchParams.has('amp')) {
    const url = req.nextUrl.clone()
    url.searchParams.delete('amp')
    return NextResponse.redirect(url, 301)
  }

  return NextResponse.next()
}

export const config = {
  // skip Next internals and static files (except the .xml/.xsl handled above)
  matcher: ['/((?!_next/|api/|favicon\\.ico|wp-content/|wp-includes/|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|woff2?|css|js|txt|webmanifest)$).*)'],
}
