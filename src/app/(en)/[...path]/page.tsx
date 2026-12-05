/**
 * Every WordPress permalink lands here: /news/kashmir/politics/{slug}/, /articles/{slug}/, /about-us/ …
 * The URL is matched by its last segment (the slug). If the visitor arrived on any other path
 * (old category, missing parent, typo'd folder), they get a single 301 to the canonical URL — so no backlink breaks.
 */
import type { Metadata } from 'next'
import Link from '@/components/Link'
import { notFound, permanentRedirect } from 'next/navigation'
import { absoluteUrl, site } from '@/config/site'
import { getMembership, getCategoryIndex, getComments, getPageBySlug, getPostBySlug, getPosts, getPostsInSections, getRankMathHead, probeWpRedirect, safe } from '@/lib/wp'
import { articleMetadata, breadcrumbLd, newsArticleLd, parseHead, robots } from '@/lib/seo'
import { formatFull, initials, railTime } from '@/lib/format'
import { countTopLevelParagraphs, splitAfterParagraphs } from '@/lib/html'
import type { Page, Story } from '@/lib/types'
import { Crumbs, JsonLd, NewsletterCTA, RawJsonLd } from '@/components/Blocks'
import { SectionHead, StoryCard, StoryImage, pillarClass } from '@/components/Story'
import { AdSlot, ReadingProgress, ShareBar } from '@/components/client/Widgets'
import { ListenButton } from '@/components/client/Listen'
import { PreferredSource } from '@/components/client/PreferredSource'
import { PremiumGate, SaveButton } from '@/components/client/Members'
import { KeepReading, type ReadingTab } from '@/components/KeepReading'
import { keepReadingTabs } from '@/config/sections'
import { CommentForm } from '@/components/client/Forms'
import { Comments } from '@/components/Comments'

export const revalidate = 300
export const dynamicParams = true
export async function generateStaticParams() {
  return [] // build nothing up front; each URL is rendered on first visit, then cached (ISR)
}

type Props = { params: Promise<{ path: string[] }> }

type Resolved = { kind: 'post'; post: Story } | { kind: 'page'; page: Page }

async function resolve(segs: string[]): Promise<Resolved> {
  const clean = segs.map((s) => decodeURIComponent(s)).filter(Boolean)
  const path = `/${clean.map(encodeURIComponent).join('/')}/`.toLowerCase()
  const slug = clean[clean.length - 1]?.toLowerCase()
  if (!slug || slug.length > 200) notFound()

  const post = await getPostBySlug(slug)
  if (post) {
    if (post.path.toLowerCase() !== path) permanentRedirect(post.path)
    return { kind: 'post', post }
  }
  const pages = await getPageBySlug(slug)
  const exact = pages.find((p) => p.path.toLowerCase() === path)
  if (exact) return { kind: 'page', page: exact }
  if (pages.length === 1) permanentRedirect(pages[0].path)

  const target = await probeWpRedirect(path)
  if (target) permanentRedirect(target)
  notFound()
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await resolve((await params).path)
  if (r.kind === 'post') {
    const head = await getRankMathHead(r.post.path)
    return articleMetadata(r.post, head ? parseHead(head) : null)
  }
  const head = await getRankMathHead(r.page.path)
  const parsed = head ? parseHead(head) : null
  return {
    title: { absolute: parsed?.title || `${r.page.title.replace(/\s*\|\s*The Azadi Times$/, '')} | ${site.name}` },
    description: parsed?.description || r.page.excerpt,
    alternates: { canonical: absoluteUrl(r.page.path) },
    robots,
    openGraph: { type: 'website', url: absoluteUrl(r.page.path), title: parsed?.og.title || r.page.title, images: r.page.image ? [r.page.image.src] : undefined },
  }
}

export default async function Page({ params }: Props) {
  const r = await resolve((await params).path)
  return r.kind === 'post' ? <Article post={r.post} /> : <StaticPage page={r.page} />
}

/* =================================================================== article */

async function Article({ post }: { post: Story }) {
  const now = Date.now()
  const idx = await getCategoryIndex()
  const cat = post.category
  const own = new Set([cat?.slug, ...(cat ? idx.ancestors(cat).map((c) => c.slug) : [])].filter(Boolean) as string[])
  const extraTabs = keepReadingTabs.filter((t) => t.slugs && !t.slugs.some((s) => own.has(s)))
  const [related, latest, comments, head, ...extra] = await Promise.all([
    cat ? safe(getPostsInSections([cat.slug], { perPage: 12, exclude: [post.id] }), null) : null,
    safe(getPosts({ perPage: 16, exclude: [post.id] }), null),
    post.commentStatus === 'open' ? getComments(post.id) : Promise.resolve([]),
    getRankMathHead(post.path),
    ...extraTabs.map((t) => safe(getPostsInSections(t.slugs!, { perPage: 8, exclude: [post.id] }), null)),
  ])
  const rel = related?.items ?? []
  const lat = (latest?.items ?? []).filter((s) => !rel.slice(0, 6).some((r) => r.id === s.id))
  const reading: ReadingTab[] = keepReadingTabs.flatMap((t): ReadingTab[] => {
    if (t.kind === 'latest') return [{ id: t.id, label: t.label ?? 'Latest', href: '/latest/', more: 'All latest news →', stories: lat.slice(6) }]
    if (t.kind === 'section') return cat ? [{ id: t.id, label: cat.short, href: cat.path, more: `More from ${cat.short} →`, stories: rel.slice(4) }] : []
    const i = extraTabs.indexOf(t)
    if (i < 0) return []
    const first = idx.bySlug.get(t.slugs![0])
    return [{ id: t.id, label: t.label ?? first?.short ?? t.id, href: first?.path, more: `More ${t.label ?? ''} →`, stories: (extra[i] as { items: Story[] } | null)?.items ?? [] }]
  })
  const url = absoluteUrl(post.path)

  const crumbs = [{ name: 'Home', path: '/' }, ...(cat ? [...idx.ancestors(cat), cat].map((c) => ({ name: c.name, path: c.path })) : [])]
  const parsed = head ? parseHead(head) : null
  const hasRankMathSchema = !!parsed?.jsonLd.length
  const hasBreadcrumbs = parsed?.jsonLd.some((j) => j.includes('BreadcrumbList'))

  // Keep-reading modules placed between paragraphs
  const html = post.contentHtml || ''
  const paras = countTopLevelParagraphs(html)
  // Where to place modules between paragraphs: an ad early (after p3), "Read more" links,
  // a second ad in long stories. Short or page-builder articles get the ad right after the text.
  const plan: { after: number; kind: 'ad' | 'read'; stories?: Story[] }[] = []
  const premium = !!post.premium
  const membership = premium ? await getMembership() : null
  if (premium) {
    /* teaser only: no modules inside it */
  } else if (paras >= 3) plan.push({ after: 2, kind: 'read', stories: rel.slice(0, 2) })
  if (paras >= 4) plan.push({ after: Math.min(4, paras - 1), kind: 'ad' })
  if (paras >= 9) plan.push({ after: 7, kind: 'read', stories: rel.slice(2, 4) })
  if (paras >= 12) plan.push({ after: 10, kind: 'ad' })
  const steps = plan.filter((m, i) => m.kind === 'ad' || (m.stories?.length ?? 0) > 0).filter((m, i, arr) => arr.findIndex((x) => x.after === m.after) === i)
  const parts = steps.length ? splitAfterParagraphs(html, steps.map((m) => m.after)) : [html]
  const adInText = steps.some((m) => m.kind === 'ad')
  const updated = new Date(post.modified).getTime() - new Date(post.date).getTime() > 30 * 60_000

  return (
    <>
      <ReadingProgress />
      {hasRankMathSchema ? parsed!.jsonLd.map((j, i) => <RawJsonLd key={i} json={j} />) : <JsonLd data={newsArticleLd(post)} />}
      {!hasBreadcrumbs && <JsonLd data={breadcrumbLd(crumbs.concat({ name: post.title, path: post.path }))} />}

      <article className={`container article ${pillarClass(post)}`}>
        <div className="article__layout">
          <div className="article__main">
            <header className="article__header">
              <Crumbs items={crumbs} />
              <div className="article__kickers">
                {cat && <Link href={cat.path} className="kicker">{cat.short}</Link>}
                {post.premium && <a href="/membership/" className="premium-tag">★ Premium</a>}
              </div>
              <h1 className="article__title">{post.title}</h1>
              {post.excerpt && <p className="article__dek">{post.excerpt}</p>}
              <div className="byline">
                <div className="byline__who">
                  <span className="avatar">
                    {post.author.avatar ? <img src={post.author.avatar} alt="" width={40} height={40} /> : initials(post.author.name)}
                  </span>
                  <div>
                    <div className="byline__name">
                      By {post.author.path ? <Link href={post.author.path} rel="author">{post.author.name}</Link> : post.author.name}
                    </div>
                    <div className="byline__dates">
                      <time dateTime={post.date}>{formatFull(post.date)}</time>
                      {updated && <> · Updated <time dateTime={post.modified}>{formatFull(post.modified)}</time></>}
                      {post.readingTime ? <> · {post.readingTime} min read</> : null}
                    </div>
                  </div>
                </div>
                <div className="byline__actions">
                  <ListenButton title={post.title} dek={post.excerpt} minutes={post.readingTime} />
                  <SaveButton path={post.path} title={post.title} image={post.image?.src} />
                  <PreferredSource />
                  <ShareBar url={url} title={post.title} />
                </div>
              </div>
            </header>

            {post.image && (
              <figure className="article__figure">
                <StoryImage image={post.image} ratio="wide" preload quality={75} sizes="(min-width: 1060px) 760px, 100vw" />
                {(post.image.caption || post.image.alt) && <figcaption>{post.image.caption || post.image.alt}</figcaption>}
              </figure>
            )}

            {premium ? (
              <>
                <JsonLd data={{ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: post.title, url, isAccessibleForFree: false, hasPart: { '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: '.paywall' } }} />
                <div className="prose premium-teaser" id="premium-teaser" dangerouslySetInnerHTML={{ __html: html }} />
                <PremiumGate postId={post.id} freeReads={membership?.free_premium_reads ?? 3} />
              </>
            ) : (
              <div className="prose">
                {parts.map((part, i) => (
                  <ArticlePart key={i} html={part} module={steps[i]} />
                ))}
                {!adInText && (
                  <div className="inline-ad"><AdSlot kind="inline" /></div>
                )}
              </div>
            )}

            {post.tags.length > 0 && (
              <div className="article__tags">
                <span>Topics:</span>
                {post.tags.map((t) => (
                  <Link key={t.id} href={t.path} className="chip">{t.name}</Link>
                ))}
              </div>
            )}

            <p className="notice">
              Spotted an error? <Link href={`/${site.pages.contact}/`}>Tell us</Link> — read our <Link href={`/${site.pages.corrections}/`}>corrections policy</Link>.
            </p>

            {post.author.path && (
              <div className="author-box">
                <span className="avatar avatar--lg">
                  {post.author.avatar ? <img src={post.author.avatar} alt="" width={72} height={72} /> : initials(post.author.name)}
                </span>
                <div>
                  <strong><Link href={post.author.path}>{post.author.name}</Link></strong>
                  {post.author.bio && <p>{post.author.bio}</p>}
                  <p><Link href={post.author.path} className="kicker">More from this author →</Link></p>
                </div>
              </div>
            )}

            <div style={{ marginTop: 40 }}>
              <NewsletterCTA source="article" compact />
            </div>

            {post.commentStatus === 'open' && (
              <section className="comments" id="comments" aria-labelledby="comments-title">
                <h2 id="comments-title">{comments.length ? `${comments.length} comment${comments.length === 1 ? '' : 's'}` : 'Comments'}</h2>
                <Comments comments={comments} />
                <CommentForm postId={post.id} />
              </section>
            )}
          </div>

          <aside className="article__aside" aria-label="More stories">
            <div className="sticky">
              <AdSlot kind="rect" />
              {lat.length > 0 && (
                <div className="rail">
                  <h2 className="rail__title"><span className="live-dot" aria-hidden="true" />Latest</h2>
                  <ol className="rail__list">
                    {lat.slice(0, 6).map((s) => (
                      <li key={s.id}>
                        <time dateTime={s.date}>{railTime(s.date, now)}</time>
                        <Link href={s.path}>{s.title}</Link>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </aside>
        </div>
      </article>

      <KeepReading title="Keep reading" tabs={reading} now={now} />
    </>
  )
}

function ArticlePart({ html, module }: { html: string; module?: { kind: 'ad' | 'read'; stories?: Story[] } }) {
  return (
    <>
      <div className="part" dangerouslySetInnerHTML={{ __html: html }} />
      {module?.kind === 'read' && module.stories?.length ? <InlineRead stories={module.stories} /> : null}
      {module?.kind === 'ad' && (
        <div className="inline-ad"><AdSlot kind="inline" /></div>
      )}
    </>
  )
}

function InlineRead({ stories }: { stories: Story[] }) {
  return (
    <aside className="inline-read" aria-label="Related stories">
      <p className="inline-read__label">Read more</p>
      <ul>
        {stories.map((s) => (
          <li key={s.id}><Link href={s.path}>{s.title}</Link></li>
        ))}
      </ul>
    </aside>
  )
}

/* =================================================================== static page */

async function StaticPage({ page }: { page: Page }) {
  const isNewsletter = page.slug === site.pages.newsletter
  const title = page.title.replace(/\s*\|\s*The Azadi Times.*$/, '')
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: 'Home', path: '/' }, { name: title, path: page.path }])} />
      <article className="container article">
        <div className="article__main" style={{ marginInline: 'auto' }}>
          <header className="article__header">
            <Crumbs items={[{ name: 'Home', path: '/' }, { name: title, path: page.path }]} />
            <h1 className="article__title">{title}</h1>
          </header>
          {isNewsletter && (
            <div style={{ marginTop: 28 }}>
              <NewsletterCTA source="newsletter-page" />
            </div>
          )}
          <div className="prose prose--page" dangerouslySetInnerHTML={{ __html: page.contentHtml }} />
        </div>
      </article>
    </>
  )
}
