import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { site } from '@/config/site'
import { getPosts, getRankMathHead, getTagBySlug, getTopTags, safe } from '@/lib/wp'
import { parseHead, robots } from '@/lib/seo'
import { ListingView, listingCanonical, parsePaging } from '@/components/Listing'

export const revalidate = 300
export const dynamicParams = true
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ path: string[] }> }

async function resolve(segs: string[]) {
  const { base, page } = parsePaging(segs.map((s) => decodeURIComponent(s).toLowerCase()))
  const tag = base.length === 1 ? await getTagBySlug(base[0]) : null
  if (!tag) notFound()
  if (base.length !== 1 || (segs.length > 1 && page === 1)) permanentRedirect(tag.path)
  return { tag, page }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tag, page } = await resolve((await params).path)
  const head = page === 1 ? await getRankMathHead(tag.path) : null
  const p = head ? parseHead(head) : null
  const title = p?.title || `${tag.name}: Latest News & Updates | ${site.name}`
  const description = p?.description || tag.description || `All ${site.name} coverage of ${tag.name}: news, analysis and opinion.`
  return {
    title: { absolute: page > 1 ? `${tag.name} — Page ${page} | ${site.name}` : title },
    description,
    alternates: { canonical: listingCanonical(tag.path, page) },
    // thin tag archives (1 story) are kept out of Google's index but still followed
    robots: tag.count < 2 ? { index: false, follow: true } : robots,
  }
}

export default async function TagPage({ params }: Props) {
  const { tag, page } = await resolve((await params).path)
  const [list, tags] = await Promise.all([getPosts({ tags: [tag.id], perPage: 19, page }), safe(getTopTags(16), [])])
  if (page > 1 && !list.items.length) notFound()
  return (
    <ListingView
      eyebrow={<span className="kicker">Topic</span>}
      title={tag.name}
      description={tag.description || `${tag.count} ${tag.count === 1 ? 'story' : 'stories'} from The Azadi Times.`}
      crumbs={[{ name: 'Home', path: '/' }, { name: 'Topics', path: '/topics/' }, { name: tag.name, path: tag.path }]}
      stories={list.items}
      page={page}
      totalPages={list.totalPages}
      basePath={tag.path}
      topTags={tags.filter((t) => t.id !== tag.id)}
      now={Date.now()}
    />
  )
}
