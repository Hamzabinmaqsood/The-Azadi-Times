import type { Metadata } from 'next'
import Link from '@/components/Link'
import { SITE_URL, site } from '@/config/site'
import { getCategoryIndex, getTopTags, safe } from '@/lib/wp'
import { Crumbs, JsonLd } from '@/components/Blocks'
import { breadcrumbLd } from '@/lib/seo'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'All Topics & Sections',
  description: `Browse every section and topic covered by ${site.name}: Kashmir, JKJAAC, Gilgit-Baltistan, Ladakh, world news, opinion, history, environment and more.`,
  alternates: { canonical: `${SITE_URL}/topics/` },
}

export default async function TopicsPage() {
  const [idx, tags] = await Promise.all([getCategoryIndex(), safe(getTopTags(100), [])])
  const groups = idx.list
    .filter((c) => c.parent === 0 && !['uncategorized', 'uncategorized-en'].includes(c.slug))
    .map((c) => ({ cat: c, kids: idx.children(c.id).flatMap((k) => [k, ...idx.children(k.id)]) }))
    .sort((a, b) => b.kids.length - a.kids.length || b.cat.count - a.cat.count)
  return (
    <div className="container">
      <JsonLd data={breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'All topics', path: '/topics/' }])} />
      <header className="page-head">
        <Crumbs items={[{ name: 'Home', path: '/' }, { name: 'All topics', path: '/topics/' }]} />
        <h1 style={{ marginTop: 14 }}>All topics &amp; sections</h1>
        <p className="page-head__desc">Everything we cover, in one place.</p>
      </header>
      <section className="section">
        <div className="section-head"><h2 className="section-head__title">Sections</h2></div>
        <div className="explore">
          {groups.map(({ cat, kids }) => (
            <div key={cat.id} className={`pl-${cat.pillar}`}>
              <h3><Link href={cat.path}>{cat.short}</Link></h3>
              <ul>
                {kids.map((k) => (
                  <li key={k.id}><Link href={k.path}>{k.short}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section className="section">
        <div className="section-head"><h2 className="section-head__title">Topics</h2></div>
        <ul className="chips">
          {tags.map((t) => (
            <li key={t.id}><Link href={t.path} className="chip">{t.name} <small>{t.count}</small></Link></li>
          ))}
        </ul>
      </section>
    </div>
  )
}
