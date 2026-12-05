import { PreferredSource } from '@/components/client/PreferredSource'
import Link from '@/components/Link'
import type { Metadata } from 'next'
import { duoColumns, homeSections, regionalColumns, trioColumns, type HomeSection } from '@/config/sections'
import { SITE_URL, site } from '@/config/site'
import { getCategoryIndex, getPosts, getPostsInSections, getTopTags, safe, takeFresh } from '@/lib/wp'
import type { Paged, Story } from '@/lib/types'
import { itemListLd, organizationLd, websiteLd } from '@/lib/seo'
import { Columns, HomeBlock, LeadPackage, PicksStrip, TopicsBlock } from '@/components/home/Sections'
import { JoinCTA, JsonLd, NewsletterCTA } from '@/components/Blocks'
import { AdSlot } from '@/components/client/Widgets'

export const revalidate = 300

export const metadata: Metadata = {
  title: { absolute: `${site.name} — Kashmir News, Politics, Human Rights & World News` },
  description: site.description,
  alternates: { canonical: `${SITE_URL}/` },
  openGraph: { url: `${SITE_URL}/`, title: `${site.name} — Independent Kashmir News`, description: site.description },
}

const EMPTY: Paged<Story> = { items: [], total: 0, totalPages: 0 }

export default async function HomePage() {
  const now = Date.now()
  const idx = await getCategoryIndex()

  // Critical data: if WordPress is down this throws and the last good page keeps being served.
  const [latest, sticky] = await Promise.all([getPosts({ perPage: 30 }), safe(getPosts({ sticky: true, perPage: 3 }), EMPTY)])

  // Everything else in parallel; each block fails independently.
  const fetchCols = (cols: { slug: string; title: string }[], n: number) =>
    Promise.all(cols.map(async (c) => ({ ...c, cat: idx.bySlug.get(c.slug), list: (await safe(getPostsInSections([c.slug], { perPage: n + 6 }), EMPTY)).items })))
  const sectionDefs = homeSections.filter((s): s is HomeSection => 'slugs' in s)
  const [picksRaw, sectionLists, regional, duo, trio, tags] = await Promise.all([
    safe(getPostsInSections(['featured'], { perPage: 10 }), EMPTY),
    Promise.all(sectionDefs.map((s) => safe(getPostsInSections(s.slugs, { perPage: s.limit + 8 }), EMPTY))),
    fetchCols(regionalColumns, 4),
    fetchCols(duoColumns, 4),
    fetchCols(trioColumns, 4),
    safe(getTopTags(30), []),
  ])

  /* ------- de-duplicate top to bottom: a story appears once on the page ------- */
  const seen = new Set<number>()
  const lead = sticky.items[0] ?? latest.items[0]
  if (!lead) return <p className="container section">No stories yet.</p>
  seen.add(lead.id)
  const leadSubs = takeFresh(latest.items.filter((s) => s.category && s.category.id === lead.category?.id), seen, 2)
  const secondary = takeFresh([...sticky.items, ...latest.items], seen, 4)
  const rail = latest.items.slice(0, 9)
  const picks = takeFresh(picksRaw.items, seen, 4)

  const listFor = new Map(sectionDefs.map((s, i) => [s.id, sectionLists[i].items]))
  const cols = (data: Awaited<ReturnType<typeof fetchCols>>, n: number) => data.map((c) => ({ title: c.title, cat: c.cat, stories: takeFresh(c.list, seen, n) }))

  const blocks = homeSections.map((sec) => {
    if ('slugs' in sec) {
      const stories = takeFresh(listFor.get(sec.id) ?? [], seen, sec.limit)
      if (stories.length < 2) return null
      return <HomeBlock key={sec.id} sec={sec} stories={stories} now={now} bySlug={idx.bySlug} />
    }
    switch (sec.special) {
      case 'ad':
        return (
          <div key={sec.id} className="container ad-wrap">
            <AdSlot kind="leader" />
          </div>
        )
      case 'newsletter':
        return (
          <section key={sec.id} className="container section" aria-label="Newsletter">
            <NewsletterCTA source="home" />
          </section>
        )
      case 'join':
        return (
          <section key={sec.id} className="container section" aria-label="Create an account">
            <JoinCTA />
          </section>
        )
      case 'regional':
        return <Columns key={sec.id} title="Across the Region" cols={cols(regional, 4)} now={now} />
      case 'duo':
        return <Columns key={sec.id} title="Business & Technology" cols={cols(duo, 4)} now={now} />
      case 'trio':
        return <Columns key={sec.id} cols={cols(trio, 4)} now={now} compact />
      case 'topics': {
        const groups = idx.list
          .filter((c) => c.parent === 0 && c.count + idx.children(c.id).length > 0 && !['uncategorized', 'uncategorized-en'].includes(c.slug))
          .map((c) => ({ cat: c, kids: idx.children(c.id) }))
          .sort((a, b) => b.kids.length - a.kids.length || b.cat.count - a.cat.count)
        return <TopicsBlock key={sec.id} tags={tags} cats={groups} />
      }
      case 'about':
        return <AboutBlock key={sec.id} bySlug={idx.bySlug} />
    }
  })

  return (
    <>
      <h1 className="sr-only">{site.name} — Kashmir News, Politics, Human Rights &amp; World News</h1>
      <JsonLd data={[organizationLd(), websiteLd(), itemListLd([lead, ...secondary, ...rail.slice(0, 5)])]} />
      <LeadPackage lead={lead} leadSubs={leadSubs} secondary={secondary} latest={rail} now={now} />
      {picks.length >= 2 && <PicksStrip stories={picks} now={now} />}
      {blocks}
    </>
  )
}

/** Evergreen, crawlable copy that tells Google (and new readers) what the site is about. */
function AboutBlock({ bySlug }: { bySlug: Map<string, { path: string }> }) {
  const l = (slug: string, text: string) => {
    const c = bySlug.get(slug)
    return c ? <Link href={c.path}>{text}</Link> : <>{text}</>
  }
  return (
    <section className="container section" aria-labelledby="about-title">
      <div className="section-head" />
      <div className="about">
        <div>
          <h2 id="about-title">Independent Kashmir news, every day</h2>
          <p>
            <strong>The Azadi Times</strong> is an independent, Kashmir-focused news publication. We report on {l('kashmir', 'Azad Jammu & Kashmir')}, {l('gilgit-baltistan', 'Gilgit-Baltistan')}, {l('ladakh', 'Ladakh')} and Jammu &amp; Kashmir, and on the regional and {l('world', 'world affairs')} that shape the lives of Kashmiris at home and in the diaspora.
          </p>
          <p>
            Our newsroom follows {l('politics', 'AJK politics')} and government, the {l('jkjaac-public-rights-movement', 'Jammu Kashmir Joint Awami Action Committee (JKJAAC) and the public rights movement')}, {l('human-rights', 'human rights')}, {l('environment', 'climate and the environment')}, {l('education', 'education')}, {l('business', 'the economy')} and {l('history', 'Kashmir’s history and heritage')} — alongside {l('travel-tourism', 'travel and tourism')} guides to Neelum, Leepa and beyond.
          </p>
          <h3>Opinion, clearly labelled</h3>
          <p>
            News, {l('analysis', 'analysis')}, {l('editorial', 'editorials')} and {l('opinion', 'opinion')} are marked on every story, so you always know what you are reading.
          </p>
          <h3>Our standards</h3>
          <p>
            Our reporting follows our published <Link href={`/${site.pages.ethics}/`}>ethics guidelines</Link>, and we fix mistakes openly under our <Link href={`/${site.pages.corrections}/`}>corrections policy</Link>. Have a tip, a correction or a story to share? <Link href={`/${site.pages.contact}/`}>Contact the newsroom</Link> or <Link href={`/${site.pages.submitStory}/`}>submit a story</Link>.
          </p>
        </div>
        <div>
          <h2>Follow the stories that matter</h2>
          <p>Get the most important Kashmir stories in your inbox each morning with our free newsletter, follow live coverage as it happens, or browse every topic we cover.</p>
          <ul className="chips" style={{ marginTop: 18 }}>
            <li><Link className="chip" href="/latest/">Latest news</Link></li>
            <li><Link className="chip" href={`/${site.pages.live}/`}>Live updates</Link></li>
            <li><Link className="chip" href={`/${site.pages.newsletter}/`}>Newsletters</Link></li>
            <li><Link className="chip" href="/topics/">All topics</Link></li>
            <li><Link className="chip" href={`/${site.pages.about}/`}>About us</Link></li>
          </ul>
          <div style={{ marginTop: 22 }}><PreferredSource compact /></div>
        </div>
      </div>
    </section>
  )
}
