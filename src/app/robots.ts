import type { MetadataRoute } from 'next'
import { SITE_INDEXABLE, SITE_URL } from '@/config/site'

export default function robots(): MetadataRoute.Robots {
  if (!SITE_INDEXABLE) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/search/', '/account/', '/wp-admin/', '/*?s=', '/*&s='] }],
    sitemap: `${SITE_URL}/sitemap_index.xml`, // Rank Math index (includes its news sitemap)
    host: SITE_URL,
  }
}
