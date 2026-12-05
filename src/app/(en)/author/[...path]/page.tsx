import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { site } from '@/config/site'
import { getAuthorBySlug, getPosts } from '@/lib/wp'
import { robots } from '@/lib/seo'
import { initials } from '@/lib/format'
import { ListingView, listingCanonical, parsePaging } from '@/components/Listing'
import { JsonLd } from '@/components/Blocks'
import { absoluteUrl } from '@/config/site'

export const revalidate = 600
export const dynamicParams = true
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ path: string[] }> }

async function resolve(segs: string[]) {
  const { base, page } = parsePaging(segs.map((s) => decodeURIComponent(s).toLowerCase()))
  const author = base.length === 1 ? await getAuthorBySlug(base[0]) : null
  if (!author?.id) notFound()
  if (base.length !== 1 || (segs.length > 1 && page === 1)) permanentRedirect(author.path!)
  return { author, page }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { author, page } = await resolve((await params).path)
  return {
    title: { absolute: `${author.name}${page > 1 ? ` — Page ${page}` : ''} | ${site.name}` },
    description: author.bio || `Articles by ${author.name} at ${site.name}.`,
    alternates: { canonical: listingCanonical(author.path!, page) },
    robots,
    openGraph: { type: 'profile', title: author.name, url: absoluteUrl(author.path!) },
  }
}

export default async function AuthorPage({ params }: Props) {
  const { author, page } = await resolve((await params).path)
  const list = await getPosts({ author: author.id, perPage: 19, page })
  if (page > 1 && !list.items.length) notFound()
  return (
    <>
      <JsonLd data={{ '@type': 'ProfilePage', mainEntity: { '@type': 'Person', name: author.name, description: author.bio, image: author.avatar, url: absoluteUrl(author.path!) } }} />
      <ListingView
        eyebrow={
          <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="avatar avatar--lg">{author.avatar ? <img src={author.avatar} alt="" width={72} height={72} /> : initials(author.name)}</span>
            <span className="kicker">Author · {list.total} stories</span>
          </span>
        }
        title={author.name}
        description={author.bio}
        crumbs={[{ name: 'Home', path: '/' }, { name: author.name, path: author.path! }]}
        stories={list.items}
        page={page}
        totalPages={list.totalPages}
        basePath={author.path!}
        now={Date.now()}
      />
    </>
  )
}
