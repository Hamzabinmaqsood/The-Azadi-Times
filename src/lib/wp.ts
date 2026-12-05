/**
 * WordPress REST data layer. Server-only.
 * Every request is cached by Next.js (ISR) and tagged so WordPress can purge it on publish.
 */
import { cache } from 'react'
import { WP_URL, site } from '@/config/site'
import { pillarBySlug, shortLabels, type Pillar } from '@/config/sections'
import { cleanExcerpt, decodeEntities, readingMinutes, stripTags, transformContent } from './html'
import type { Author, Category, Comment, Page, Paged, Story, StoryImage, Tag } from './types'

const API = `${WP_URL}/wp-json`
export const LIST_TTL = 300 // 5 min safety net; publishes purge instantly via /api/revalidate
const TERMS_TTL = 3600

export class WPError extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

type Params = Record<string, string | number | boolean | undefined | null>

async function wp<T>(path: string, params: Params = {}, opts: { revalidate?: number; tags?: string[] } = {}) {
  const url = new URL(API + path)
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  let res: Response
  try {
    res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'AzadiTimes-Frontend/1.0' },
      next: { revalidate: opts.revalidate ?? LIST_TTL, tags: ['wp', ...(opts.tags ?? [])] },
    })
  } catch (e) {
    throw new WPError(`WordPress unreachable: ${(e as Error).message}`, 503)
  }
  // Asking for a page past the end is not an error for us
  if (res.status === 400 && params.page && Number(params.page) > 1) return { data: [] as unknown as T, total: 0, totalPages: 0 }
  if (!res.ok) throw new WPError(`WordPress ${res.status} for ${url.pathname}`, res.status)
  const data = (await res.json()) as T
  return {
    data,
    total: Number(res.headers.get('x-wp-total') || 0),
    totalPages: Number(res.headers.get('x-wp-totalpages') || 0),
  }
}

/** Authenticated server→WordPress call for the companion plugin (newsletter, accounts, comments). */
export async function wpSecure<T>(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Azadi-Secret': process.env.HEADLESS_SECRET || '' },
    body: JSON.stringify(body),
    cache: 'no-store',
  })
  let data: T
  try {
    data = (await res.json()) as T
  } catch {
    data = {} as T
  }
  return { ok: res.ok, status: res.status, data }
}

export const pathOf = (link: string): string => {
  try {
    const u = new URL(link)
    return u.pathname.endsWith('/') ? u.pathname : `${u.pathname}/`
  } catch {
    return '/'
  }
}

/* ------------------------------------------------------------------ categories */

interface RawTerm { id: number; name: string; slug: string; parent?: number; count: number; description?: string; link: string; taxonomy?: string }

export interface CategoryIndex {
  list: Category[]
  byId: Map<number, Category>
  bySlug: Map<string, Category>
  byPath: Map<string, Category>
  /** permalink directory (/news/kashmir/) → category, used to find a post's primary category */
  byPostDir: Map<string, Category>
  children: (id: number) => Category[]
  descendants: (id: number) => number[]
  ancestors: (c: Category) => Category[]
}

export const getCategoryIndex = cache(async (): Promise<CategoryIndex> => {
  const raw: RawTerm[] = []
  for (let page = 1; page <= 5; page++) {
    const r = await wp<RawTerm[]>('/wp/v2/categories', { per_page: 100, page, _fields: 'id,name,slug,parent,count,description,link' }, { revalidate: TERMS_TTL, tags: ['wp:terms'] })
    raw.push(...r.data)
    if (page >= r.totalPages) break
  }
  const byIdRaw = new Map(raw.map((c) => [c.id, c]))
  const top = (c: RawTerm): RawTerm => {
    let cur = c
    for (let i = 0; i < 10 && cur.parent && byIdRaw.get(cur.parent); i++) cur = byIdRaw.get(cur.parent)!
    return cur
  }
  const list: Category[] = raw.map((c) => ({
    id: c.id,
    name: decodeEntities(c.name),
    short: shortLabels[c.slug] ?? decodeEntities(c.name).split(',')[0].replace(/\s+News$/, '').trim(),
    slug: c.slug,
    parent: c.parent ?? 0,
    count: c.count,
    description: stripTags(c.description || ''),
    path: pathOf(c.link),
    pillar: (pillarBySlug[c.slug] ?? pillarBySlug[top(c).slug] ?? 'news') as Pillar,
  }))
  const byId = new Map(list.map((c) => [c.id, c]))
  const bySlug = new Map(list.map((c) => [c.slug, c]))
  const byPath = new Map(list.map((c) => [c.path, c]))
  // "/topic/news/kashmir/" → "/news/kashmir/" (the category base is the first path segment)
  const byPostDir = new Map(list.map((c) => [`/${c.path.split('/').filter(Boolean).slice(1).join('/')}/`, c]))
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
  return { list, byId, bySlug, byPath, byPostDir, children, descendants, ancestors }
})

/* ------------------------------------------------------------------ posts */

const LIST_FIELDS = 'id,date_gmt,modified_gmt,slug,link,title,excerpt,author,featured_media,categories,tags,sticky,jetpack_featured_media_url,azadi,_links,_embedded'
const FULL_FIELDS = `${LIST_FIELDS},content,comment_status`

interface RawMedia { source_url?: string; alt_text?: string; caption?: { rendered: string }; media_details?: { width?: number; height?: number }; code?: string }
interface RawAuthor { id?: number; name?: string; slug?: string; description?: string; avatar_urls?: Record<string, string>; code?: string }
interface RawPost {
  id: number; date_gmt: string; modified_gmt: string; slug: string; link: string
  title: { rendered: string }; excerpt?: { rendered: string }; content?: { rendered: string }
  author: number; featured_media: number; categories?: number[]; tags?: number[]; sticky?: boolean
  comment_status?: string
  jetpack_featured_media_url?: string
  azadi?: { author?: { id: number; name: string; slug: string; avatar?: string; bio?: string }; primary_category?: number; reading_time?: number; premium?: boolean }
  _embedded?: { 'wp:featuredmedia'?: RawMedia[]; author?: RawAuthor[]; 'wp:term'?: RawTerm[][] }
}

const utc = (d?: string) => (d ? (d.endsWith('Z') ? d : `${d}Z`) : new Date().toISOString())

function imageOf(raw: RawPost | { _embedded?: RawPost['_embedded']; jetpack_featured_media_url?: string }, alt: string): StoryImage | undefined {
  const m = raw._embedded?.['wp:featuredmedia']?.[0]
  if (m && m.source_url && !m.code) {
    return {
      src: m.source_url,
      alt: decodeEntities(m.alt_text || '') || alt,
      width: m.media_details?.width,
      height: m.media_details?.height,
      caption: m.caption ? stripTags(m.caption.rendered) : undefined,
    }
  }
  if (raw.jetpack_featured_media_url) return { src: raw.jetpack_featured_media_url, alt }
  return undefined
}

function authorOf(raw: RawPost): Author {
  const a = raw.azadi?.author
  if (a?.name) return { id: a.id, name: a.name, slug: a.slug, path: a.slug ? `/author/${a.slug}/` : undefined, avatar: a.avatar, bio: a.bio }
  const e = raw._embedded?.author?.[0]
  if (e && e.name && !e.code) {
    return { id: e.id, name: e.name, slug: e.slug, path: e.slug ? `/author/${e.slug}/` : undefined, avatar: e.avatar_urls?.['96'], bio: e.description }
  }
  return { name: site.name }
}

function toStory(raw: RawPost, idx: CategoryIndex, withContent = false): Story {
  const path = pathOf(raw.link)
  const title = decodeEntities(raw.title?.rendered || '')
  const categories = (raw.categories || []).map((id) => idx.byId.get(id)).filter(Boolean) as Category[]
  const dir = path.split('/').filter(Boolean).slice(0, -1)
  const fromPermalink = dir.length ? idx.byPostDir.get(`/${dir.join('/')}/`) : undefined
  const fromMeta = raw.azadi?.primary_category ? idx.byId.get(raw.azadi.primary_category) : undefined
  const fallback = categories.find((c) => !['featured', 'uncategorized', 'uncategorized-en'].includes(c.slug))
  const termGroups = raw._embedded?.['wp:term'] || []
  const tags: Tag[] = termGroups
    .flat()
    .filter((t) => t && t.taxonomy === 'post_tag')
    .map((t) => ({ id: t.id, name: decodeEntities(t.name), slug: t.slug, count: t.count ?? 0, path: pathOf(t.link) }))
  const html = withContent ? transformContent(raw.content?.rendered || '') : undefined
  return {
    id: raw.id,
    slug: raw.slug,
    path,
    title,
    excerpt: cleanExcerpt(raw.excerpt?.rendered || ''),
    date: utc(raw.date_gmt),
    modified: utc(raw.modified_gmt),
    image: imageOf(raw, title),
    category: fromPermalink || fromMeta || fallback || categories[0],
    categories,
    tags,
    author: authorOf(raw),
    sticky: !!raw.sticky,
    readingTime: raw.azadi?.reading_time || (html ? readingMinutes(html) : undefined),
    contentHtml: html,
    commentStatus: raw.comment_status,
    premium: !!raw.azadi?.premium,
  }
}

interface ListQuery {
  perPage?: number
  page?: number
  categories?: number[]
  tags?: number[]
  author?: number
  search?: string
  exclude?: number[]
  sticky?: boolean
}

export async function getPosts(q: ListQuery = {}): Promise<Paged<Story>> {
  const [idx, r] = await Promise.all([
    getCategoryIndex(),
    wp<RawPost[]>(
      '/wp/v2/posts',
      {
        per_page: q.perPage ?? 10,
        page: q.page ?? 1,
        categories: q.categories?.join(','),
        tags: q.tags?.join(','),
        author: q.author,
        search: q.search,
        exclude: q.exclude?.length ? q.exclude.slice(0, 50).join(',') : undefined,
        sticky: q.sticky,
        _embed: 'wp:featuredmedia,author',
        _fields: LIST_FIELDS,
      },
      { tags: ['wp:lists'], revalidate: q.search ? 120 : LIST_TTL },
    ),
  ])
  return { items: r.data.map((p) => toStory(p, idx)), total: r.total, totalPages: r.totalPages }
}

/** Posts in any of these categories (children included). */
export async function getPostsInSections(slugs: string[], q: Omit<ListQuery, 'categories'> = {}): Promise<Paged<Story>> {
  const idx = await getCategoryIndex()
  const ids = slugs.flatMap((s) => {
    const c = idx.bySlug.get(s)
    return c ? idx.descendants(c.id) : []
  })
  if (!ids.length) return { items: [], total: 0, totalPages: 0 }
  return getPosts({ ...q, categories: [...new Set(ids)] })
}

export const getPostBySlug = cache(async (slug: string): Promise<Story | null> => {
  const [idx, r] = await Promise.all([
    getCategoryIndex(),
    wp<RawPost[]>('/wp/v2/posts', { slug, _embed: 'wp:featuredmedia,author,wp:term', _fields: FULL_FIELDS }, { tags: ['wp:posts', `wp:slug:${slug}`] }),
  ])
  const raw = r.data[0]
  return raw ? toStory(raw, idx, true) : null
})

export async function getPostById(id: number): Promise<Story | null> {
  const idx = await getCategoryIndex()
  try {
    const r = await wp<RawPost>(`/wp/v2/posts/${id}`, { _embed: 'wp:featuredmedia,author', _fields: LIST_FIELDS }, { tags: ['wp:posts'] })
    return toStory(r.data, idx)
  } catch (e) {
    if (e instanceof WPError && (e.status === 404 || e.status === 401)) return null
    throw e
  }
}

/* ------------------------------------------------------------------ pages */

interface RawPage { id: number; slug: string; link: string; title: { rendered: string }; excerpt?: { rendered: string }; content: { rendered: string }; date_gmt: string; modified_gmt: string; jetpack_featured_media_url?: string; _embedded?: RawPost['_embedded'] }

export const getPageBySlug = cache(async (slug: string): Promise<Page[]> => {
  const r = await wp<RawPage[]>('/wp/v2/pages', { slug, _embed: 'wp:featuredmedia', _fields: 'id,slug,link,title,excerpt,content,date_gmt,modified_gmt,jetpack_featured_media_url,_links,_embedded' }, { tags: ['wp:pages'] })
  return r.data.map((p) => {
    const title = decodeEntities(p.title.rendered)
    return {
      id: p.id,
      slug: p.slug,
      path: pathOf(p.link),
      title,
      excerpt: cleanExcerpt(p.excerpt?.rendered || '', 160),
      contentHtml: transformContent(p.content.rendered),
      date: utc(p.date_gmt),
      modified: utc(p.modified_gmt),
      image: imageOf(p, title),
    }
  })
})

/* ------------------------------------------------------------------ tags & authors */

const toTag = (t: RawTerm): Tag => ({ id: t.id, name: decodeEntities(t.name), slug: t.slug, count: t.count, path: pathOf(t.link) })

export const getTagBySlug = cache(async (slug: string): Promise<(Tag & { description: string }) | null> => {
  const r = await wp<RawTerm[]>('/wp/v2/tags', { slug, _fields: 'id,name,slug,count,link,description' }, { revalidate: TERMS_TTL, tags: ['wp:terms'] })
  const t = r.data[0]
  return t ? { ...toTag(t), description: stripTags(t.description || '') } : null
})

export const getTopTags = cache(async (n = 20): Promise<Tag[]> => {
  const r = await wp<RawTerm[]>('/wp/v2/tags', { per_page: n, orderby: 'count', order: 'desc', _fields: 'id,name,slug,count,link' }, { revalidate: TERMS_TTL, tags: ['wp:terms'] })
  return r.data.map(toTag)
})

export const getAuthorBySlug = cache(async (slug: string): Promise<Author | null> => {
  // 1) Core endpoint (works when a security plugin is not blocking /users)
  try {
    const r = await wp<RawAuthor[]>('/wp/v2/users', { slug, _fields: 'id,name,slug,description,avatar_urls' }, { revalidate: TERMS_TTL, tags: ['wp:terms'] })
    const a = r.data[0]
    if (a?.id) return { id: a.id, name: a.name || slug, slug: a.slug, path: `/author/${a.slug}/`, avatar: a.avatar_urls?.['96'], bio: a.description }
  } catch {}
  // 2) Companion plugin endpoint (public profile of authors with published posts only)
  try {
    const r = await wp<{ id: number; name: string; slug: string; avatar?: string; bio?: string }>(`/azadi/v1/author/${encodeURIComponent(slug)}`, {}, { revalidate: TERMS_TTL, tags: ['wp:terms'] })
    if (r.data?.id) return { ...r.data, path: `/author/${r.data.slug}/` }
  } catch {}
  return null
})

/* ------------------------------------------------------------------ comments */

interface RawComment { id: number; parent: number; author_name: string; author_avatar_urls?: Record<string, string>; date_gmt: string; content: { rendered: string } }

export async function getComments(postId: number): Promise<Comment[]> {
  try {
    const r = await wp<RawComment[]>('/wp/v2/comments', { post: postId, per_page: 100, order: 'asc', _fields: 'id,parent,author_name,author_avatar_urls,date_gmt,content' }, { tags: [`wp:comments:${postId}`], revalidate: 600 })
    return r.data.map((c) => ({ id: c.id, parent: c.parent, author: decodeEntities(c.author_name || 'Reader'), avatar: c.author_avatar_urls?.['48'], date: utc(c.date_gmt), html: c.content.rendered }))
  } catch {
    return []
  }
}

/* ------------------------------------------------------------------ SEO (Rank Math) */

/** Rank Math's own <head> for a URL (titles, descriptions, schema) — needs "Headless CMS Support" ON in Rank Math. */
export async function getRankMathHead(path: string): Promise<string | null> {
  const home = (process.env.WP_HOME_URL || WP_URL).replace(/\/$/, '')
  try {
    const r = await wp<{ success?: boolean; head?: string }>('/rankmath/v1/getHead', { url: `${home}${path}` }, { tags: ['wp:seo'] })
    return r.data?.success && r.data.head ? r.data.head : null
  } catch {
    return null
  }
}

/**
 * Ask WordPress how it would redirect an unknown URL (Rank Math redirections, changed slugs, etc.).
 * Returns the front-end path to 301 to, or null.
 */
export async function probeWpRedirect(path: string): Promise<string | null> {
  try {
    const res = await fetch(`${WP_URL}${path}`, {
      method: 'GET',
      redirect: 'manual',
      headers: { 'X-Azadi-Probe': '1', 'User-Agent': 'AzadiTimes-Frontend/1.0' },
      next: { revalidate: 3600, tags: ['wp', 'wp:redirects'] },
    })
    const loc = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && loc) {
      const target = new URL(loc, WP_URL)
      const p = target.pathname + (target.search || '')
      if (p !== path && !p.startsWith('/wp-login') && !p.startsWith('/wp-admin')) return p
    }
  } catch {}
  return null
}

/* ------------------------------------------------------------------ helpers */

/** Take n stories not yet shown on the page (homepage de-duplication). */
export function takeFresh(list: Story[], seen: Set<number>, n: number): Story[] {
  const out: Story[] = []
  for (const s of list) {
    if (out.length >= n) break
    if (seen.has(s.id)) continue
    seen.add(s.id)
    out.push(s)
  }
  return out
}

/** Swallow errors for non-critical page modules (a failed "Sport" list must not break the homepage). */
export async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p
  } catch (e) {
    console.error('[wp]', (e as Error).message)
    return fallback
  }
}

/* ------------------------------------------------------------------ membership */

export interface MembershipSettings {
  enabled: boolean
  price_monthly: string
  price_yearly: string
  price_monthly_intl: string
  price_yearly_intl: string
  checkout_monthly_url: string
  checkout_yearly_url: string
  payment_instructions: string
  whatsapp: string
  free_premium_reads: number
}
export const MEMBERSHIP_DEFAULTS: MembershipSettings = {
  enabled: true,
  price_monthly: 'Rs 299',
  price_yearly: 'Rs 2,499',
  price_monthly_intl: '$2.99',
  price_yearly_intl: '$24.99',
  checkout_monthly_url: '',
  checkout_yearly_url: '',
  payment_instructions: '',
  whatsapp: '',
  free_premium_reads: 3,
}
/** Prices & payment details, edited in WordPress → Settings → Azadi Membership. */
export const getMembership = cache(async (): Promise<MembershipSettings> => {
  try {
    const r = await wp<Partial<MembershipSettings>>('/azadi/v1/membership', {}, { revalidate: 600, tags: ['wp:membership'] })
    return { ...MEMBERSHIP_DEFAULTS, ...r.data }
  } catch {
    return MEMBERSHIP_DEFAULTS
  }
})
