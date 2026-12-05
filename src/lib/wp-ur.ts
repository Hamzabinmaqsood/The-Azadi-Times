/**
 * Urdu edition data layer — the separate Urdu WordPress at {WP_URL}/urdu. Server-only.
 *
 * That install returns AIOSEO blobs on every REST object (≈60 KB per post, `_fields` is ignored),
 * which is too big for Next's fetch cache. So raw responses are never cached: each function maps the
 * response to compact objects and caches *those* (unstable_cache), tagged 'ur' for instant purges.
 */
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { WP_URL } from '@/config/site'
import type { Pillar } from '@/config/sections'
import { cleanExcerpt, decodeEntities, readingMinutes, rewriteOrigins, stripTags, transformContent } from './html'
import type { Category, Paged, Story, StoryImage, Tag } from './types'
import { pathOf, WPError } from './wp'

export const UR_BASE = `${WP_URL}/urdu`
const API = `${UR_BASE}/wp-json`
export const UR_LIST_TTL = 300
const UR_TERMS_TTL = 3600
export const UR_NAME = 'دی آزادی ٹائمز'

type Params = Record<string, string | number | boolean | undefined | null>

async function raw<T>(path: string, params: Params = {}) {
  const url = new URL(API + path)
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  let res: Response
  try {
    res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'AzadiTimes-Frontend/1.0' }, cache: 'no-store' })
  } catch (e) {
    throw new WPError(`Urdu WordPress unreachable: ${(e as Error).message}`, 503)
  }
  if (res.status === 400 && params.page && Number(params.page) > 1) return { data: [] as unknown as T, total: 0, totalPages: 0 }
  if (!res.ok) throw new WPError(`Urdu WordPress ${res.status} for ${url.pathname}`, res.status)
  return { data: (await res.json()) as T, total: Number(res.headers.get('x-wp-total') || 0), totalPages: Number(res.headers.get('x-wp-totalpages') || 0) }
}

/* ------------------------------------------------------------------ categories */

interface RawTerm { id: number; name: string; slug: string; parent?: number; count: number; description?: string; link: string; taxonomy?: string; aioseo_head_json?: AioHead }

/** Section colour from the Urdu category name. */
function pillarOf(name: string): Pillar {
  const n = name.replace(/\s+/g, '')
  if (/عالمی|دنیا|بین\s?الاقوامی/.test(n)) return 'world'
  if (/کالم|مضمون|رائے|اداریہ|تجزیہ|شاعری|ادب/.test(n)) return 'opinion'
  if (/تجارت|کاروبار|معیشت|ڈیزائن|ٹیکنالوجی/.test(n)) return 'business'
  if (/صحت|سائنس|ماحول|موسم/.test(n)) return 'environment'
  if (/کھیل|کرکٹ/.test(n)) return 'sport'
  if (/اسلام|تاریخ|تعلیم|دلچسپ|سفر|پہیلی|پہلیاں|تصاویر|ثقافت|اتبعني/.test(n)) return 'features'
  return 'news'
}

export interface UrCategoryIndex {
  list: Category[]
  byId: Map<number, Category>
  /** decoded path (/urdu/category/آزاد-کشمیر/) → category */
  byPath: Map<string, Category>
  children: (id: number) => Category[]
  descendants: (id: number) => number[]
  ancestors: (c: Category) => Category[]
  seo: Record<number, AioHead | undefined>
}

const dec = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
export const decodedPath = (p: string) => dec(p).toLowerCase()

const fetchCats = unstable_cache(
  async () => {
    const out: RawTerm[] = []
    for (let page = 1; page <= 5; page++) {
      const r = await raw<RawTerm[]>('/wp/v2/categories', { per_page: 100, page, hide_empty: false })
      out.push(...r.data)
      if (page >= r.totalPages) break
    }
    return out.map((c) => ({
      cat: {
        id: c.id,
        name: decodeEntities(c.name),
        short: decodeEntities(c.name),
        slug: c.slug,
        parent: c.parent ?? 0,
        count: c.count,
        description: stripTags(c.description || ''),
        path: rewritePath(pathOf(c.link)),
        pillar: pillarOf(decodeEntities(c.name)),
      } satisfies Category,
      seo: pickHead(c.aioseo_head_json),
    }))
  },
  ['ur-cats-v1'],
  { revalidate: UR_TERMS_TTL, tags: ['ur', 'ur:terms'] },
)

export const getUrCategoryIndex = cache(async (): Promise<UrCategoryIndex> => {
  const rows = await fetchCats()
  const list = rows.map((r) => r.cat)
  const byId = new Map(list.map((c) => [c.id, c]))
  const byPath = new Map(list.map((c) => [decodedPath(c.path), c]))
  const children = (id: number) => list.filter((c) => c.parent === id)
  const descendants = (id: number): number[] => [id, ...children(id).flatMap((c) => descendants(c.id))]
  const ancestors = (c: Category) => {
    const out: Category[] = []
    let cur = c
    for (let i = 0; i < 10 && cur.parent && byId.get(cur.parent); i++) {
      cur = byId.get(cur.parent)!
      out.unshift(cur)
    }
    return out
  }
  return { list, byId, byPath, children, descendants, ancestors, seo: Object.fromEntries(rows.map((r) => [r.cat.id, r.seo])) }
})

/** Urdu WordPress links are /urdu/… already; only make sure they are site-relative. */
const rewritePath = (p: string) => (p.startsWith('/urdu') ? p : `/urdu${p}`)

/* ------------------------------------------------------------------ posts */

interface RawMedia { source_url?: string; alt_text?: string; caption?: { rendered: string }; media_details?: { width?: number; height?: number }; code?: string }
interface RawPost {
  id: number; date_gmt: string; modified_gmt: string; slug: string; link: string
  title: { rendered: string }; excerpt?: { rendered: string }; content?: { rendered: string }
  author: number; featured_media: number; categories?: number[]; tags?: number[]; sticky?: boolean; comment_status?: string
  jetpack_featured_media_url?: string
  aioseo_head_json?: AioHead
  _embedded?: { 'wp:featuredmedia'?: RawMedia[]; author?: { name?: string; slug?: string; code?: string; description?: string; avatar_urls?: Record<string, string> }[]; 'wp:term'?: RawTerm[][] }
}

const utc = (d?: string) => (d ? (d.endsWith('Z') ? d : `${d}Z`) : new Date().toISOString())

function imageOf(p: RawPost, alt: string): StoryImage | undefined {
  const m = p._embedded?.['wp:featuredmedia']?.[0]
  if (m && m.source_url && !m.code) return { src: m.source_url, alt: decodeEntities(m.alt_text || '') || alt, width: m.media_details?.width, height: m.media_details?.height, caption: m.caption ? stripTags(m.caption.rendered) : undefined }
  if (p.jetpack_featured_media_url) return { src: p.jetpack_featured_media_url, alt }
  return undefined
}

/** Compact post (categories as ids — joined with the category index at read time). */
interface UrPostRow {
  id: number; slug: string; path: string; title: string; excerpt: string; date: string; modified: string
  image?: StoryImage; cats: number[]; tags: Tag[]; author: string; html?: string; commentStatus?: string; seo?: AioHead
}

function toRow(p: RawPost, full: boolean): UrPostRow {
  const title = decodeEntities(p.title?.rendered || '')
  const a = p._embedded?.author?.[0]
  const tags: Tag[] = (p._embedded?.['wp:term'] || [])
    .flat()
    .filter((t) => t && t.taxonomy === 'post_tag')
    .map((t) => ({ id: t.id, name: decodeEntities(t.name), slug: t.slug, count: t.count ?? 0, path: rewritePath(pathOf(t.link)) }))
  return {
    id: p.id,
    slug: p.slug,
    path: rewritePath(pathOf(p.link)),
    title,
    excerpt: cleanExcerpt(p.excerpt?.rendered || ''),
    date: utc(p.date_gmt),
    modified: utc(p.modified_gmt),
    image: imageOf(p, title),
    cats: p.categories || [],
    tags,
    author: a && a.name && !a.code ? decodeEntities(a.name) : UR_NAME,
    html: full ? transformContent(p.content?.rendered || '') : undefined,
    commentStatus: full ? p.comment_status : undefined,
    seo: full ? pickHead(p.aioseo_head_json) : undefined,
  }
}

function toStory(r: UrPostRow, idx: UrCategoryIndex): Story {
  const categories = r.cats.map((id) => idx.byId.get(id)).filter(Boolean) as Category[]
  const real = categories.filter((c) => !/^uncategorized/i.test(c.slug) && c.name !== 'Uncategorized')
  // most specific category first (a child like مظفرآباد beats its parent آزاد کشمیر)
  const primary = real.find((c) => !real.some((o) => o.parent === c.id)) ?? real[0] ?? categories[0]
  return {
    id: r.id,
    slug: r.slug,
    path: r.path,
    title: r.title,
    excerpt: r.excerpt,
    date: r.date,
    modified: r.modified,
    image: r.image,
    category: primary,
    categories,
    tags: r.tags,
    author: { name: r.author },
    sticky: false,
    readingTime: r.html ? readingMinutes(r.html) : undefined,
    contentHtml: r.html,
    commentStatus: r.commentStatus,
  }
}

interface ListQuery { perPage?: number; page?: number; categories?: number[]; tags?: number[]; search?: string; exclude?: number[]; sticky?: boolean }

const fetchList = unstable_cache(
  async (q: ListQuery) => {
    const r = await raw<RawPost[]>('/wp/v2/posts', {
      per_page: q.perPage ?? 10,
      page: q.page ?? 1,
      categories: q.categories?.join(','),
      tags: q.tags?.join(','),
      search: q.search,
      exclude: q.exclude?.length ? q.exclude.slice(0, 50).join(',') : undefined,
      sticky: q.sticky,
      _embed: 'wp:featuredmedia,author',
      _fields: 'id,date_gmt,modified_gmt,slug,link,title,excerpt,author,featured_media,categories,tags,sticky,jetpack_featured_media_url,_links,_embedded',
    })
    return { rows: r.data.map((p) => toRow(p, false)), total: r.total, totalPages: r.totalPages }
  },
  ['ur-list-v1'],
  { revalidate: UR_LIST_TTL, tags: ['ur', 'ur:lists'] },
)

export async function getUrPosts(q: ListQuery = {}): Promise<Paged<Story>> {
  const [idx, r] = await Promise.all([getUrCategoryIndex(), fetchList(q)])
  return { items: r.rows.map((row) => toStory(row, idx)), total: r.total, totalPages: r.totalPages }
}

/** Posts in a category (children included). */
export async function getUrPostsInCategory(id: number, q: Omit<ListQuery, 'categories'> = {}): Promise<Paged<Story>> {
  const idx = await getUrCategoryIndex()
  return getUrPosts({ ...q, categories: idx.descendants(id) })
}

export const getUrPost = cache(async (id: number): Promise<{ story: Story; seo?: AioHead } | null> => {
  const row = await unstable_cache(
    async () => {
      try {
        const r = await raw<RawPost>(`/wp/v2/posts/${id}`, { _embed: 'wp:featuredmedia,author,wp:term' })
        return toRow(r.data, true)
      } catch (e) {
        if (e instanceof WPError && (e.status === 404 || e.status === 401 || e.status === 403)) return null
        throw e
      }
    },
    ['ur-post-v1', String(id)],
    { revalidate: UR_LIST_TTL, tags: ['ur', 'ur:posts', `ur:post:${id}`] },
  )()
  if (!row) return null
  const idx = await getUrCategoryIndex()
  return { story: toStory(row, idx), seo: row.seo }
})

/* ------------------------------------------------------------------ tags */

const toTag = (t: RawTerm): Tag & { seo?: AioHead } => ({ id: t.id, name: decodeEntities(t.name), slug: t.slug, count: t.count, path: rewritePath(pathOf(t.link)), seo: pickHead(t.aioseo_head_json) })

export const getUrTagBySlug = cache(async (slug: string) =>
  unstable_cache(
    async () => {
      const r = await raw<RawTerm[]>('/wp/v2/tags', { slug })
      return r.data[0] ? toTag(r.data[0]) : null
    },
    ['ur-tag-v1', slug],
    { revalidate: UR_TERMS_TTL, tags: ['ur', 'ur:terms'] },
  )(),
)

export const getUrTopTags = cache(async (n = 20): Promise<Tag[]> =>
  unstable_cache(
    async () => {
      const r = await raw<RawTerm[]>('/wp/v2/tags', { per_page: n, orderby: 'count', order: 'desc' })
      return r.data.map((t) => {
        const { seo: _s, ...tag } = toTag(t)
        return tag
      })
    },
    ['ur-top-tags-v1', String(n)],
    { revalidate: UR_TERMS_TTL, tags: ['ur', 'ur:terms'] },
  )(),
)

/* ------------------------------------------------------------------ SEO (All in One SEO) */

export interface AioHead {
  title?: string
  description?: string
  canonical?: string
  robots?: string
  ogImage?: string
  ogTitle?: string
  ogDescription?: string
  schema?: string
}

/** Keep only what the <head> needs from AIOSEO's (huge) JSON, with URLs moved to azaditimes.com. */
function pickHead(h?: Record<string, unknown> | AioHead): AioHead | undefined {
  if (!h || typeof h !== 'object') return undefined
  const o = h as Record<string, unknown>
  const s = (k: string) => (typeof o[k] === 'string' && o[k] ? rewriteOrigins(decodeEntities(String(o[k]))) : undefined)
  const schema = o.schema && typeof o.schema === 'object' ? rewriteOrigins(JSON.stringify(o.schema)) : undefined
  return { title: s('title'), description: s('description'), canonical: s('canonical_url'), robots: s('robots'), ogImage: s('og:image'), ogTitle: s('og:title'), ogDescription: s('og:description'), schema }
}

/* ------------------------------------------------------------------ helpers */

export { takeFresh, safe } from './wp'
