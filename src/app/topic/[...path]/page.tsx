import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { site } from '@/config/site'
import { getCategoryIndex, getPostsInSections, getRankMathHead, getTopTags, probeWpRedirect, safe } from '@/lib/wp'
import { parseHead, robots } from '@/lib/seo'
import { ListingView, listingCanonical, parsePaging } from '@/components/Listing'

export const revalidate = 300
export const dynamicParams = true
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ path: string[] }> }
const PER_PAGE = 19

async function resolve(segs: string[]) {
  const { base, page } = parsePaging(segs.map((s) => decodeURIComponent(s).toLowerCase()))
  const basePath = `/topic/${base.join('/')}/`
  const idx = await getCategoryIndex()
  let cat = idx.byPath.get(basePath)
  if (!cat) {
    // /topic/kashmir/ → /topic/news/kashmir/ (category moved under a parent)
    const bySlug = idx.bySlug.get(base[base.length - 1] ?? '')
    if (bySlug) permanentRedirect(page > 1 ? `${bySlug.path}page/${page}/` : bySlug.path)
    const target = await probeWpRedirect(basePath)
    if (target) permanentRedirect(target)
    notFound()
  }
  if (segs.length >= 2 && page === 1 && segs[segs.length - 2] === 'page') permanentRedirect(cat.path)
  return { idx, cat, page }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cat, page } = await resolve((await params).path)
  const head = page === 1 ? await getRankMathHead(cat.path) : null
  const p = head ? parseHead(head) : null
  const title = p?.title || `${cat.name} News: Latest ${cat.name} Headlines & Updates | ${site.name}`
  const description = p?.description || cat.description || `The latest ${cat.name} news, analysis and updates from ${site.name}.`
  return {
    title: { absolute: page > 1 ? `${title.replace(` | ${site.name}`, '')} — Page ${page} | ${site.name}` : title },
    description,
    alternates: { canonical: listingCanonical(cat.path, page) },
    robots,
    openGraph: { type: 'website', title: p?.og.title || title, description, url: listingCanonical(cat.path, page) },
  }
}

export default async function CategoryPage({ params }: Props) {
  const { idx, cat, page } = await resolve((await params).path)
  const [list, tags] = await Promise.all([getPostsInSections([cat.slug], { perPage: PER_PAGE, page }), safe(getTopTags(16), [])])
  if (page > 1 && !list.items.length) notFound()
  const ancestors = idx.ancestors(cat)
  const kids = idx.children(cat.id).filter((k) => k.count > 0 || idx.children(k.id).length)
  const siblings = cat.parent ? idx.children(cat.parent) : []
  const chipSource = kids.length ? kids : siblings
  const chips = [
    ...(kids.length ? [{ label: 'All', href: cat.path, current: true }] : cat.parent ? [{ label: `All ${idx.byId.get(cat.parent)?.short ?? ''}`, href: idx.byId.get(cat.parent)!.path }] : []),
    ...chipSource.map((c) => ({ label: c.short, href: c.path, current: c.id === cat.id })),
  ]
  return (
    <ListingView
      eyebrow={<span className="kicker">{ancestors.map((a) => a.short).join(' · ') || 'Section'}</span>}
      title={cat.name}
      description={cat.description || undefined}
      chips={chips}
      crumbs={[{ name: 'Home', path: '/' }, ...ancestors.map((a) => ({ name: a.name, path: a.path })), { name: cat.name, path: cat.path }]}
      stories={list.items}
      page={page}
      totalPages={list.totalPages}
      basePath={cat.path}
      pillar={cat.pillar}
      topTags={tags}
      now={Date.now()}
    />
  )
}
