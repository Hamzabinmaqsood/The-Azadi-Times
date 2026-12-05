/**
 * Urdu edition pages, at the same addresses as the old Urdu WordPress theme:
 *   /urdu/                      home
 *   /urdu/4848/                 article (numeric permalinks)
 *   /urdu/category/…/           section (+ /page/2/)
 *   /urdu/tag/…/                topic (+ /page/2/)
 *   /urdu/latest/               all news (+ /page/2/);  /urdu/page/2/ → /urdu/latest/page/2/
 * Everything else under /urdu (Elementor pages, tools, feeds, sitemaps) is passed to WordPress by src/proxy.ts.
 */
import type { Metadata } from 'next'
import Link from '@/components/Link'
import { notFound, permanentRedirect } from 'next/navigation'
import { absoluteUrl, site } from '@/config/site'
import { ur, urVariants } from '@/config/urdu'
import type { HomeSection } from '@/config/sections'
import { setLang } from '@/lib/i18n'
import { robots, breadcrumbLd, itemListLd } from '@/lib/seo'
import { formatFull, railTime } from '@/lib/format'
import { countTopLevelParagraphs, splitAfterParagraphs } from '@/lib/html'
import type { Category, Paged, Story, Tag } from '@/lib/types'
import { type AioHead, decodedPath, getUrCategoryIndex, getUrPost, getUrPosts, getUrPostsInCategory, getUrTagBySlug, getUrTopTags, safe, takeFresh, type UrCategoryIndex } from '@/lib/wp-ur'
import { Crumbs, JsonLd, NewsletterCTA, RawJsonLd } from '@/components/Blocks'
import { ListingView, parsePaging } from '@/components/Listing'
import { SectionHead, StoryCard, StoryImage, pillarClass } from '@/components/Story'
import { HomeBlock, LeadPackage, TopicsBlock } from '@/components/home/Sections'
import { AdSlot, ReadingProgress, ShareBar } from '@/components/client/Widgets'
import { ListenButton } from '@/components/client/Listen'
import { PreferredSource } from '@/components/client/PreferredSource'
import { SaveButton } from '@/components/client/Members'
import { KeepReading, type ReadingTab } from '@/components/KeepReading'
import { urSections } from '@/components/ur/Chrome'

export const revalidate = 300
export const dynamicParams = true
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ path?: string[] }> }
const EMPTY: Paged<Story> = { items: [], total: 0, totalPages: 0 }
const HOME = '/urdu/'

type Route =
  | { kind: 'home' }
  | { kind: 'post'; id: number }
  | { kind: 'category'; cat: Category; page: number }
  | { kind: 'tag'; tag: Tag & { seo?: AioHead }; page: number }
  | { kind: 'latest'; page: number }

const dec = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

async function route(segsRaw: string[] = []): Promise<Route> {
  const segs = segsRaw.map(dec).filter(Boolean)
  if (!segs.length) return { kind: 'home' }
  const [head, ...rest] = segs
  if (/^\d+$/.test(head) && rest.length === 0) return { kind: 'post', id: Number(head) }
  if (head === 'page' && rest.length === 1 && /^\d+$/.test(rest[0])) permanentRedirect(rest[0] === '1' ? '/urdu/latest/' : `/urdu/latest/page/${rest[0]}/`)
  const { base, page } = parsePaging(rest)
  if (head === 'latest' && base.length === 0) return { kind: 'latest', page }
  if (head === 'category' && base.length) {
    const idx = await getUrCategoryIndex()
    const want = decodedPath(`/urdu/category/${base.join('/')}/`)
    const cat = idx.byPath.get(want) ?? idx.list.find((c) => decodedPath(c.path).endsWith(`/${base[base.length - 1].toLowerCase()}/`))
    if (cat) {
      if (decodedPath(cat.path) !== want) permanentRedirect(page > 1 ? `${cat.path}page/${page}/` : cat.path)
      return { kind: 'category', cat, page }
    }
  }
  if (head === 'tag' && base.length === 1) {
    const tag = (await getUrTagBySlug(encodeURIComponent(base[0]).toLowerCase())) ?? (await getUrTagBySlug(base[0]))
    if (tag) return { kind: 'tag', tag, page }
  }
  notFound()
}

/* =================================================================== metadata */

function aioMeta(seo: AioHead | undefined, path: string, fallback: { title: string; description?: string; image?: string }, type: 'article' | 'website' = 'website'): Metadata {
  const url = absoluteUrl(path)
  const title = (seo?.title || fallback.title).trim()
  return {
    title: { absolute: title.includes(ur.name) ? title : `${title} | ${ur.name}` },
    description: seo?.description || fallback.description,
    alternates: { canonical: url },
    robots,
    openGraph: { type, url, title: seo?.ogTitle || fallback.title, description: seo?.ogDescription || seo?.description || fallback.description, locale: ur.locale, siteName: ur.name, images: seo?.ogImage || fallback.image ? [seo?.ogImage || fallback.image!] : undefined },
    twitter: { card: 'summary_large_image', title: seo?.ogTitle || fallback.title },
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  setLang('ur')
  const r = await route((await params).path)
  switch (r.kind) {
    case 'home':
      return { title: { absolute: `${ur.name} — کشمیر کی تازہ ترین خبریں، تجزیے اور کالم` }, description: ur.description, alternates: { canonical: absoluteUrl(HOME) }, openGraph: { url: absoluteUrl(HOME), title: ur.name, description: ur.description, locale: ur.locale } }
    case 'post': {
      const p = await getUrPost(r.id)
      if (!p) notFound()
      const m = aioMeta(p.seo, p.story.path, { title: p.story.title, description: p.story.excerpt, image: p.story.image?.src }, 'article')
      return { ...m, openGraph: { ...m.openGraph, type: 'article', publishedTime: p.story.date, modifiedTime: p.story.modified } as Metadata['openGraph'] }
    }
    case 'category': {
      const idx = await getUrCategoryIndex()
      const path = r.page > 1 ? `${r.cat.path}page/${r.page}/` : r.cat.path
      const m = aioMeta(r.page > 1 ? undefined : idx.seo[r.cat.id], path, { title: r.page > 1 ? `${r.cat.name} — صفحہ ${r.page}` : `${r.cat.name} کی تازہ ترین خبریں`, description: r.cat.description || `${r.cat.name}: ${ur.name} پر تازہ ترین خبریں، تجزیے اور رپورٹس۔` })
      return m
    }
    case 'tag': {
      const path = r.page > 1 ? `${r.tag.path}page/${r.page}/` : r.tag.path
      const m = aioMeta(r.page > 1 ? undefined : r.tag.seo, path, { title: r.page > 1 ? `${r.tag.name} — صفحہ ${r.page}` : r.tag.name, description: `${r.tag.name} سے متعلق تمام خبریں اور مضامین — ${ur.name}` })
      return r.tag.count < 2 ? { ...m, robots: { index: false, follow: true } } : m
    }
    case 'latest': {
      const path = r.page > 1 ? `/urdu/latest/page/${r.page}/` : '/urdu/latest/'
      return aioMeta(undefined, path, { title: r.page > 1 ? `تازہ ترین خبریں — صفحہ ${r.page}` : 'تازہ ترین خبریں', description: `${ur.name}: آزاد کشمیر، جموں و کشمیر اور دنیا کی تمام تازہ خبریں۔` })
    }
  }
}

/* =================================================================== page */

export default async function UrduPage({ params }: Props) {
  setLang('ur')
  const r = await route((await params).path)
  setLang('ur')
  switch (r.kind) {
    case 'home':
      return <Home />
    case 'post': {
      const p = await getUrPost(r.id)
      if (!p) notFound()
      return <Article post={p.story} seo={p.seo} />
    }
    case 'category':
      return <CategoryListing cat={r.cat} page={r.page} />
    case 'tag':
      return <TagListing tag={r.tag} page={r.page} />
    case 'latest':
      return <Latest page={r.page} />
  }
}

/* =================================================================== home */

async function Home() {
  const now = Date.now()
  const idx = await getUrCategoryIndex()
  const latest = await getUrPosts({ perPage: 30 })
  const sections = urSections(idx).slice(0, urVariants.length)
  const limits: Record<string, number> = { feature: 7, spotlight: 4, grid: 4, ranked: 5, tinted: 4, scroller: 8 }
  const lists = await Promise.all(sections.map((c, i) => safe(getUrPostsInCategory(c.id, { perPage: limits[urVariants[i]] + 10 }), EMPTY)))
  const tags = await safe(getUrTopTags(30), [])
  setLang('ur')

  const seen = new Set<number>()
  const lead = latest.items[0]
  if (!lead) return <p className="container section">ابھی کوئی خبر موجود نہیں۔</p>
  seen.add(lead.id)
  const leadSubs = takeFresh(latest.items.filter((s) => s.category && s.category.id === lead.category?.id), seen, 2)
  const secondary = takeFresh(latest.items, seen, 4)
  const rail = latest.items.slice(0, 9)
  const bySlug = new Map(idx.list.map((c) => [c.slug, c]))

  const blocks: React.ReactNode[] = []
  sections.forEach((cat, i) => {
    const variant = urVariants[i]
    const sec: HomeSection = { id: `ur-${cat.id}`, title: cat.short, slugs: [cat.slug], variant, limit: limits[variant] }
    const stories = takeFresh(lists[i].items, seen, sec.limit)
    if (stories.length >= 2) blocks.push(<HomeBlock key={sec.id} sec={sec} stories={stories} now={now} bySlug={bySlug} />)
    if (i === 0 || i === 4 || i === 8)
      blocks.push(
        <div key={`ad-${i}`} className="container ad-wrap">
          <AdSlot kind="leader" />
        </div>,
      )
    if (i === 2)
      blocks.push(
        <section key="nl" className="container section" aria-label="نیوز لیٹر">
          <NewsletterCTA source="home" />
        </section>,
      )
  })
  // stories not shown in any section yet
  const more = takeFresh(latest.items, seen, 8)

  return (
    <>
      <h1 className="sr-only">{ur.name} — کشمیر کی تازہ ترین خبریں، تجزیے اور کالم</h1>
      <JsonLd data={[urOrgLd(), urWebsiteLd(), itemListLd([lead, ...secondary, ...rail.slice(0, 5)])]} />
      <LeadPackage lead={lead} leadSubs={leadSubs} secondary={secondary} latest={rail} now={now} />
      {blocks}
      {more.length >= 4 && (
        <section className="container section">
          <SectionHead title="مزید خبریں" href="/urdu/latest/" />
          <div className="grid grid-4">
            {more.map((s) => (
              <StoryCard key={s.id} story={s} now={now} size="sm" sizes="(min-width: 900px) 300px, 90vw" />
            ))}
          </div>
        </section>
      )}
      <TopicsBlockUr tags={tags} idx={idx} />
      <AboutUr idx={idx} />
    </>
  )
}

function TopicsBlockUr({ tags, idx }: { tags: Tag[]; idx: UrCategoryIndex }) {
  const cats = urSections(idx).map((c) => ({ cat: c, kids: idx.children(c.id).filter((k) => k.count > 0) }))
  return <TopicsBlock tags={tags} cats={cats} title="دی آزادی ٹائمز کے موضوعات" href={null} />
}

function AboutUr({ idx }: { idx: UrCategoryIndex }) {
  const top = urSections(idx).slice(0, 8)
  return (
    <section className="container section" aria-labelledby="about-title">
      <div className="section-head" />
      <div className="about">
        <div>
          <h2 id="about-title">کشمیر کی آزاد آواز، ہر روز</h2>
          <p>
            <strong>دی آزادی ٹائمز اردو</strong> ایک آزاد اور خودمختار خبر رساں ادارہ ہے جو آزاد جموں و کشمیر، مقبوضہ جموں و کشمیر، گلگت بلتستان اور لداخ کی خبریں، عوامی مسائل اور انسانی حقوق کی صورتحال قارئین تک پہنچاتا ہے۔ ہم خطے کو متاثر کرنے والی علاقائی اور عالمی خبروں پر بھی گہری نظر رکھتے ہیں۔
          </p>
          <p>
            ہماری کوریج میں{' '}
            {top.map((c, i) => (
              <span key={c.id}>
                <Link href={c.path}>{c.short}</Link>
                {i < top.length - 2 ? '، ' : i === top.length - 2 ? ' اور ' : ''}
              </span>
            ))}{' '}
            شامل ہیں — خبریں، تجزیے، کالم اور تحقیقی رپورٹس۔
          </p>
          <h3>ہمارے اصول</h3>
          <p>
            ہم اپنے شائع شدہ <Link href={`/${site.pages.ethics}/`}>ضابطہ اخلاق</Link> کی پابندی کرتے ہیں اور غلطی کی صورت میں کھلے دل سے تصحیح کرتے ہیں۔ کوئی خبر، تصحیح یا تجویز ہو تو <Link href={`/${site.pages.contact}/`}>ہم سے رابطہ کریں</Link>۔
          </p>
        </div>
        <div>
          <h2>اہم خبروں سے باخبر رہیں</h2>
          <p>ہر صبح کشمیر کی اہم ترین خبریں مفت نیوز لیٹر کے ذریعے حاصل کریں، یا انگریزی ایڈیشن میں مزید رپورٹس پڑھیں۔</p>
          <ul className="chips" style={{ marginTop: 18 }}>
            <li><Link className="chip" href="/urdu/latest/">تازہ ترین خبریں</Link></li>
            <li><Link className="chip" href={`/${site.pages.newsletter}/`}>نیوز لیٹر</Link></li>
            <li><a className="chip" href="/" lang="en">English edition</a></li>
            <li><Link className="chip" href={`/${site.pages.about}/`}>ہمارے بارے میں</Link></li>
          </ul>
          <div style={{ marginTop: 22 }}><PreferredSource lang="ur" card /></div>
        </div>
      </div>
    </section>
  )
}

const urOrgLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'NewsMediaOrganization',
  '@id': `${absoluteUrl('/')}#organization`,
  name: site.name,
  alternateName: ur.name,
  url: absoluteUrl('/'),
  logo: { '@type': 'ImageObject', url: absoluteUrl(site.logoSquare), width: 1200, height: 1200 },
  sameAs: site.social.map((s) => s.url),
})
const urWebsiteLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${absoluteUrl(HOME)}#website`,
  name: ur.name,
  url: absoluteUrl(HOME),
  inLanguage: 'ur',
  publisher: { '@id': `${absoluteUrl('/')}#organization` },
  potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${absoluteUrl('/urdu/search/')}?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
})

/* =================================================================== listings */

async function CategoryListing({ cat, page }: { cat: Category; page: number }) {
  const idx = await getUrCategoryIndex()
  const [posts, tags] = await Promise.all([getUrPostsInCategory(cat.id, { perPage: 21, page }), safe(getUrTopTags(16), [])])
  setLang('ur')
  if (page > 1 && !posts.items.length) notFound()
  const parent = cat.parent ? idx.byId.get(cat.parent) : undefined
  const kids = idx.children(cat.id).filter((k) => k.count > 0)
  const siblings = parent ? idx.children(parent.id).filter((k) => k.count > 0) : []
  const chips = kids.length ? kids.map((k) => ({ label: k.short, href: k.path })) : siblings.map((k) => ({ label: k.short, href: k.path, current: k.id === cat.id }))
  const crumbs = [{ name: 'سرورق', path: HOME }, ...[...idx.ancestors(cat), cat].map((c) => ({ name: c.name, path: c.path }))]
  return (
    <ListingView
      eyebrow={parent ? <Link href={parent.path} className="kicker">{parent.short}</Link> : undefined}
      title={cat.name}
      description={cat.description || `${cat.name} سے متعلق ${ur.name} کی تمام خبریں، تجزیے اور رپورٹس۔`}
      chips={chips}
      crumbs={crumbs}
      stories={posts.items}
      page={page}
      totalPages={posts.totalPages}
      basePath={cat.path}
      pillar={cat.pillar}
      topTags={tags}
      now={Date.now()}
    />
  )
}

async function TagListing({ tag, page }: { tag: Tag; page: number }) {
  const [posts, tags] = await Promise.all([getUrPosts({ tags: [tag.id], perPage: 21, page }), safe(getUrTopTags(16), [])])
  setLang('ur')
  if (page > 1 && !posts.items.length) notFound()
  return (
    <ListingView
      eyebrow={<span className="kicker">موضوع</span>}
      title={tag.name}
      description={`${tag.name} سے متعلق تمام خبریں اور مضامین۔`}
      crumbs={[{ name: 'سرورق', path: HOME }, { name: tag.name, path: tag.path }]}
      stories={posts.items}
      page={page}
      totalPages={posts.totalPages}
      basePath={tag.path}
      topTags={tags.filter((t) => t.id !== tag.id)}
      now={Date.now()}
    />
  )
}

async function Latest({ page }: { page: number }) {
  const [posts, tags] = await Promise.all([getUrPosts({ perPage: 21, page }), safe(getUrTopTags(16), [])])
  setLang('ur')
  if (page > 1 && !posts.items.length) notFound()
  return (
    <ListingView
      title="تازہ ترین خبریں"
      description="آزاد کشمیر، جموں و کشمیر، گلگت بلتستان اور دنیا بھر کی تمام تازہ خبریں، تازہ ترین پہلے۔"
      crumbs={[{ name: 'سرورق', path: HOME }, { name: 'تازہ ترین', path: '/urdu/latest/' }]}
      stories={posts.items}
      page={page}
      totalPages={posts.totalPages}
      basePath="/urdu/latest/"
      topTags={tags}
      now={Date.now()}
    />
  )
}

/* =================================================================== article */

async function Article({ post, seo }: { post: Story; seo?: AioHead }) {
  const now = Date.now()
  const idx = await getUrCategoryIndex()
  const cat = post.category
  const ownTop = cat ? (idx.ancestors(cat)[0] ?? cat) : undefined
  const others = urSections(idx).filter((c) => c.id !== ownTop?.id).slice(0, 3)
  const [related, latest, ...extra] = await Promise.all([
    cat ? safe(getUrPostsInCategory(cat.id, { perPage: 12, exclude: [post.id] }), null) : null,
    safe(getUrPosts({ perPage: 16, exclude: [post.id] }), null),
    ...others.map((c) => safe(getUrPostsInCategory(c.id, { perPage: 8, exclude: [post.id] }), null)),
  ])
  setLang('ur')
  const rel = related?.items ?? []
  const lat = (latest?.items ?? []).filter((s) => !rel.slice(0, 6).some((r) => r.id === s.id))
  const reading: ReadingTab[] = [
    { id: 'latest', label: 'تازہ ترین', href: '/urdu/latest/', more: 'تمام تازہ خبریں ←', stories: lat.slice(6) },
    ...(cat ? [{ id: 'section', label: cat.short, href: cat.path, more: `${cat.short} سے مزید ←`, stories: rel.slice(4) }] : []),
    ...others.map((c, i) => ({ id: `c${c.id}`, label: c.short, href: c.path, more: `${c.short} سے مزید ←`, stories: extra[i]?.items ?? [] })),
  ]
  const url = absoluteUrl(post.path)
  const crumbs = [{ name: 'سرورق', path: HOME }, ...(cat ? [...idx.ancestors(cat), cat].map((c) => ({ name: c.name, path: c.path })) : [])]

  const html = post.contentHtml || ''
  const paras = countTopLevelParagraphs(html)
  const plan: { after: number; kind: 'ad' | 'read'; stories?: Story[] }[] = []
  if (paras >= 3) plan.push({ after: 2, kind: 'read', stories: rel.slice(0, 2) })
  if (paras >= 4) plan.push({ after: Math.min(4, paras - 1), kind: 'ad' })
  if (paras >= 9) plan.push({ after: 7, kind: 'read', stories: rel.slice(2, 4) })
  if (paras >= 12) plan.push({ after: 10, kind: 'ad' })
  const steps = plan.filter((m) => m.kind === 'ad' || (m.stories?.length ?? 0) > 0).filter((m, i, arr) => arr.findIndex((x) => x.after === m.after) === i)
  const parts = steps.length ? splitAfterParagraphs(html, steps.map((m) => m.after)) : [html]
  const adInText = steps.some((m) => m.kind === 'ad')
  const updated = new Date(post.modified).getTime() - new Date(post.date).getTime() > 30 * 60_000

  return (
    <>
      <ReadingProgress />
      {seo?.schema ? <RawJsonLd json={seo.schema} /> : <JsonLd data={urArticleLd(post)} />}
      {!seo?.schema?.includes('BreadcrumbList') && <JsonLd data={breadcrumbLd(crumbs.concat({ name: post.title, path: post.path }))} />}

      <article className={`container article ${pillarClass(post)}`}>
        <div className="article__layout">
          <div className="article__main">
            <header className="article__header">
              <Crumbs items={crumbs} />
              {cat && <Link href={cat.path} className="kicker">{cat.short}</Link>}
              <h1 className="article__title">{post.title}</h1>
              {post.excerpt && <p className="article__dek">{post.excerpt}</p>}
              <div className="byline">
                <div className="byline__who">
                  <span className="avatar" aria-hidden="true">آ</span>
                  <div>
                    <div className="byline__name">{post.author.name}</div>
                    <div className="byline__dates">
                      <time dateTime={post.date}>{formatFull(post.date)}</time>
                      {updated && <> · اپ ڈیٹ: <time dateTime={post.modified}>{formatFull(post.modified)}</time></>}
                      {post.readingTime ? <> · {post.readingTime} منٹ کی پڑھائی</> : null}
                    </div>
                  </div>
                </div>
                <div className="byline__actions">
                  <ListenButton lang="ur" title={post.title} dek={post.excerpt} minutes={post.readingTime} />
                  <SaveButton path={post.path} title={post.title} image={post.image?.src} />
                  <PreferredSource lang="ur" />
                  <ShareBar url={url} title={post.title} />
                </div>
              </div>
            </header>

            {post.image && (
              <figure className="article__figure">
                <StoryImage image={post.image} ratio="wide" preload quality={75} sizes="(min-width: 1060px) 760px, 100vw" />
                {post.image.caption && <figcaption>{post.image.caption}</figcaption>}
              </figure>
            )}

            <div className="prose">
              {parts.map((part, i) => (
                <ArticlePart key={i} html={part} module={steps[i]} />
              ))}
              {!adInText && (
                <div className="inline-ad"><AdSlot kind="inline" /></div>
              )}
            </div>

            {post.tags.length > 0 && (
              <div className="article__tags">
                <span>موضوعات:</span>
                {post.tags.map((t) => (
                  <Link key={t.id} href={t.path} className="chip">{t.name}</Link>
                ))}
              </div>
            )}

            <p className="notice">
              کوئی غلطی نظر آئی؟ <Link href={`/${site.pages.contact}/`}>ہمیں بتائیں</Link>۔
            </p>

            <div style={{ marginTop: 40 }}>
              <NewsletterCTA source="article" compact />
            </div>
          </div>

          <aside className="article__aside" aria-label="مزید خبریں">
            <div className="sticky">
              <AdSlot kind="rect" />
              {lat.length > 0 && (
                <div className="rail">
                  <h2 className="rail__title"><span className="live-dot" aria-hidden="true" />تازہ ترین</h2>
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

      <KeepReading title="مزید پڑھیں" tabs={reading} now={now} />
    </>
  )
}

function ArticlePart({ html, module }: { html: string; module?: { kind: 'ad' | 'read'; stories?: Story[] } }) {
  return (
    <>
      <div className="part" dangerouslySetInnerHTML={{ __html: html }} />
      {module?.kind === 'read' && module.stories?.length ? (
        <aside className="inline-read" aria-label="متعلقہ خبریں">
          <p className="inline-read__label">یہ بھی پڑھیں</p>
          <ul>
            {module.stories.map((s) => (
              <li key={s.id}><Link href={s.path}>{s.title}</Link></li>
            ))}
          </ul>
        </aside>
      ) : null}
      {module?.kind === 'ad' && (
        <div className="inline-ad"><AdSlot kind="inline" /></div>
      )}
    </>
  )
}

function urArticleLd(s: Story) {
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: s.title.slice(0, 110),
    inLanguage: 'ur',
    datePublished: s.date,
    dateModified: s.modified,
    mainEntityOfPage: absoluteUrl(s.path),
    image: s.image ? [s.image.src] : undefined,
    author: { '@type': 'Organization', name: ur.name },
    publisher: { '@type': 'NewsMediaOrganization', name: site.name, logo: { '@type': 'ImageObject', url: absoluteUrl(site.logoSquare) } },
  }
}
