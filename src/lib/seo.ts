import type { Metadata } from 'next'
import { SITE_INDEXABLE, SITE_URL, absoluteUrl, site } from '@/config/site'
import { decodeEntities, rewriteOrigins } from './html'
import type { Story } from './types'

export const robots: Metadata['robots'] = SITE_INDEXABLE
  ? { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } }
  : { index: false, follow: false }

const attr = (tag: string, name: string) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'))
  return m ? decodeEntities(m[2] ?? m[3] ?? '') : undefined
}

export interface ParsedHead {
  title?: string
  description?: string
  canonical?: string
  robots?: string
  og: Record<string, string>
  twitter: Record<string, string>
  jsonLd: string[]
}

/** Turn Rank Math's raw <head> HTML into structured values (with every URL moved to the new domain). */
export function parseHead(rawHead: string): ParsedHead {
  const head = rewriteOrigins(rawHead)
  const out: ParsedHead = { og: {}, twitter: {}, jsonLd: [] }
  const t = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (t) out.title = decodeEntities(t[1].trim())
  for (const tag of head.match(/<meta\b[^>]*>/gi) || []) {
    const name = attr(tag, 'name')
    const prop = attr(tag, 'property')
    const content = attr(tag, 'content')
    if (content === undefined) continue
    if (name === 'description') out.description = content
    else if (name === 'robots') out.robots = content
    else if (prop?.startsWith('og:')) out.og[prop.slice(3)] ??= content
    else if (name?.startsWith('twitter:')) out.twitter[name.slice(8)] ??= content
  }
  const canon = head.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i)
  if (canon) out.canonical = attr(canon[0], 'href')
  for (const m of head.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) out.jsonLd.push(m[1].trim())
  return out
}

/** Build Next.js metadata, preferring Rank Math's values and falling back to the post data. */
export function articleMetadata(story: Story, head: ParsedHead | null): Metadata {
  const url = absoluteUrl(story.path)
  const title = head?.title || `${story.title} | ${site.name}`
  const description = head?.description || story.excerpt
  const image = head?.og.image || story.image?.src
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: head?.robots?.includes('noindex') || !SITE_INDEXABLE ? { index: false, follow: true } : robots,
    authors: [{ name: story.author.name, url: story.author.path ? absoluteUrl(story.author.path) : undefined }],
    openGraph: {
      type: 'article',
      url,
      title: head?.og.title || story.title,
      description: head?.og.description || description,
      siteName: site.name,
      locale: site.locale,
      publishedTime: story.date,
      modifiedTime: story.modified,
      section: story.category?.name,
      tags: story.tags.map((t) => t.name),
      images: image ? [{ url: image, width: story.image?.width, height: story.image?.height, alt: story.image?.alt }] : undefined,
    },
    twitter: { card: 'summary_large_image', site: site.twitterHandle, title: head?.twitter.title || story.title, description, images: image ? [image] : undefined },
  }
}

/* ----------------------------------------------------------------- JSON-LD */

export const organizationLd = () => ({
  '@type': 'NewsMediaOrganization',
  '@id': `${SITE_URL}/#organization`,
  name: site.name,
  url: SITE_URL,
  logo: { '@type': 'ImageObject', url: absoluteUrl(site.logoSquare), width: 1024, height: 1024 },
  sameAs: site.social.map((s) => s.url),
  publishingPrinciples: absoluteUrl(`/${site.pages.ethics}/`),
  correctionsPolicy: absoluteUrl(`/${site.pages.corrections}/`),
  ethicsPolicy: absoluteUrl(`/${site.pages.ethics}/`),
})

export const websiteLd = () => ({
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  url: SITE_URL,
  name: site.name,
  description: site.description,
  inLanguage: 'en',
  publisher: { '@id': `${SITE_URL}/#organization` },
  potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/search/?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
})

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  }
}

export function newsArticleLd(s: Story) {
  return {
    '@type': 'NewsArticle',
    '@id': `${absoluteUrl(s.path)}#article`,
    mainEntityOfPage: absoluteUrl(s.path),
    headline: s.title.slice(0, 110),
    description: s.excerpt,
    image: s.image ? [s.image.src] : undefined,
    datePublished: s.date,
    dateModified: s.modified,
    articleSection: s.category?.name,
    keywords: s.tags.map((t) => t.name).join(', ') || undefined,
    wordCount: s.contentHtml ? s.contentHtml.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length : undefined,
    author: s.author.slug
      ? { '@type': 'Person', name: s.author.name, url: absoluteUrl(s.author.path!) }
      : { '@type': 'Organization', name: site.name, url: SITE_URL },
    publisher: { '@id': `${SITE_URL}/#organization` },
    isAccessibleForFree: true,
    inLanguage: 'en',
  }
}

export function itemListLd(stories: Story[]) {
  return {
    '@type': 'ItemList',
    itemListElement: stories.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: absoluteUrl(s.path), name: s.title })),
  }
}

/** Serialize safely for a <script type="application/ld+json"> tag. */
export const ldJson = (graph: object | object[]) =>
  JSON.stringify(Array.isArray(graph) ? { '@context': 'https://schema.org', '@graph': graph } : { '@context': 'https://schema.org', ...graph }).replace(/</g, '\\u003c')
