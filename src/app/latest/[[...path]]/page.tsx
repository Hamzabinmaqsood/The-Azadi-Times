import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { site } from '@/config/site'
import { getPosts, getTopTags, safe } from '@/lib/wp'
import { robots } from '@/lib/seo'
import { ListingView, listingCanonical, parsePaging } from '@/components/Listing'

export const revalidate = 120
export const dynamicParams = true
export async function generateStaticParams() {
  return [{ path: [] }]
}

type Props = { params: Promise<{ path?: string[] }> }
const BASE = '/latest/'

function pageOf(segs: string[] = []) {
  if (!segs.length) return 1
  const { base, page } = parsePaging(segs)
  if (base.length || page < 2) notFound()
  return page
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = pageOf((await params).path)
  return {
    title: { absolute: `Latest News from Kashmir & the World${page > 1 ? ` — Page ${page}` : ''} | ${site.name}` },
    description: `Every story from ${site.name}, newest first: Kashmir, Gilgit-Baltistan, Ladakh, politics, human rights and world news.`,
    alternates: { canonical: listingCanonical(BASE, page) },
    robots,
  }
}

export default async function LatestPage({ params }: Props) {
  const page = pageOf((await params).path)
  const [list, tags] = await Promise.all([getPosts({ perPage: 19, page }), safe(getTopTags(16), [])])
  if (page > 1 && !list.items.length) notFound()
  return (
    <ListingView
      eyebrow={<span className="kicker"><span className="live-dot" aria-hidden="true" /> Updated continuously</span>}
      title="Latest news"
      description="Every story we publish, newest first."
      crumbs={[{ name: 'Home', path: '/' }, { name: 'Latest', path: BASE }]}
      stories={list.items}
      page={page}
      totalPages={list.totalPages}
      basePath={BASE}
      topTags={tags}
      now={Date.now()}
    />
  )
}
