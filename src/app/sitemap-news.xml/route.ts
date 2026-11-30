import { absoluteUrl, site } from '@/config/site'
import { getPosts } from '@/lib/wp'

export const revalidate = 300

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Google News sitemap: stories from the last 48 hours. */
export async function GET() {
  const { items } = await getPosts({ perPage: 100 })
  const cutoff = Date.now() - 48 * 3600_000
  const urls = items
    .filter((s) => new Date(s.date).getTime() > cutoff)
    .map(
      (s) => `<url><loc>${esc(absoluteUrl(s.path))}</loc><news:news><news:publication><news:name>${esc(site.name)}</news:name><news:language>en</news:language></news:publication><news:publication_date>${s.date}</news:publication_date><news:title>${esc(s.title)}</news:title></news:news>${s.image ? `<image:image><image:loc>${esc(s.image.src)}</image:loc></image:image>` : ''}</url>`,
    )
    .join('')
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls}</urlset>`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=UTF-8', 'Cache-Control': 'public, s-maxage=300' } })
}
