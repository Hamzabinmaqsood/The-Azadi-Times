import Link from '@/components/Link'
import type { HomeSection } from '@/config/sections'
import type { Category, Story, Tag } from '@/lib/types'
import { initials, railTime } from '@/lib/format'
import { href, t } from '@/lib/i18n'
import { Meta, SectionHead, StoryCard, StoryImage, pillarClass } from '../Story'

type Props = { stories: Story[]; now: number }
const subsOf = (sec: HomeSection, bySlug: Map<string, Category>) =>
  (sec.subs ?? []).map((s) => ({ label: s.label, href: bySlug.get(s.slug)?.path ?? '#' })).filter((s) => s.href !== '#')

/* ---------------------------------------------------------------- lead package */
export function LeadPackage({ lead, leadSubs, secondary, latest, now }: { lead: Story; leadSubs: Story[]; secondary: Story[]; latest: Story[]; now: number }) {
  return (
    <section className="container lead" aria-labelledby="top-stories">
      <h2 id="top-stories" className="sr-only">{t('Top stories')}</h2>
      <div className="lead__grid">
        <div className="lead__main">
          <div className="lead__hero">
            <StoryCard story={lead} now={now} as="h2" size="xxl" excerpt author ratio="wide" preload quality={75} sizes="(min-width: 1100px) 560px, (min-width: 900px) 52vw, 100vw" subs={leadSubs} />
          </div>
          <div className="lead__secondary">
            {secondary.map((s, i) =>
              i === 0 ? (
                <StoryCard key={s.id} story={s} now={now} size="lg" ratio="wide" sizes="(min-width: 900px) 320px, 100vw" />
              ) : (
                <StoryCard key={s.id} story={s} now={now} variant="row" size="sm" divided />
              ),
            )}
          </div>
        </div>
        <aside className="rail" aria-labelledby="latest-title">
          <h2 id="latest-title" className="rail__title"><span className="live-dot" aria-hidden="true" />{t('Latest')}</h2>
          <ol className="rail__list">
            {latest.map((s) => (
              <li key={s.id}>
                <time dateTime={s.date}>{railTime(s.date, now)}</time>
                <Link href={s.path}>{s.title}</Link>
              </li>
            ))}
          </ol>
          <Link href={href('/latest/')} className="rail__more">{t('All latest news →')}</Link>
        </aside>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- Editor's picks strip */
export function PicksStrip({ stories, now }: Props) {
  return (
    <section className="container section" aria-labelledby="picks">
      <div className="section-head pl-features">
        <h2 id="picks" className="section-head__title">{t('Must Read')}</h2>
      </div>
      <div className="grid grid-4">
        {stories.map((s) => (
          <StoryCard key={s.id} story={s} now={now} size="sm" sizes="(min-width: 900px) 300px, 90vw" />
        ))}
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- section variants */
export function HomeBlock({ sec, stories, now, bySlug }: { sec: HomeSection; stories: Story[]; now: number; bySlug: Map<string, Category> }) {
  const cat = bySlug.get(sec.slugs[0])
  const href = cat?.path
  const pillar = cat?.pillar ?? 'news'
  const head = <SectionHead title={sec.title} href={href} subs={subsOf(sec, bySlug)} dek={sec.dek} pillar={pillar} />
  const [first, ...rest] = stories

  switch (sec.variant) {
    case 'feature':
      return (
        <section className={`container section pl-${pillar}`}>
          {head}
          <div className="feature">
            <StoryCard story={first} now={now} size="xl" excerpt ratio="wide" sizes="(min-width: 900px) 640px, 100vw" />
            <div className="stack stack-divided">
              {rest.map((s, i) => (
                <StoryCard key={s.id} story={s} now={now} variant={i < 3 ? 'row' : 'text'} size="sm" />
              ))}
            </div>
          </div>
        </section>
      )
    case 'spotlight':
      return (
        <div className="band band--dark">
          <section className="container section">
            {head}
            <div className="spotlight">
              <StoryCard story={first} now={now} size="xl" excerpt ratio="wide" sizes="(min-width: 900px) 700px, 100vw" />
              <div className="stack stack-divided">
                {rest.map((s) => (
                  <StoryCard key={s.id} story={s} now={now} variant="row" size="md" />
                ))}
              </div>
            </div>
          </section>
        </div>
      )
    case 'opinion':
      return (
        <div className="band band--warm">
          <section className="container section pl-opinion">
            {head}
            <div className="grid grid-4">
              {stories.map((s) => (
                <article key={s.id} className="opinion-card card pl-opinion">
                  <span className="opinion-card__quote" aria-hidden="true">“</span>
                  {s.category && <Link href={s.category.path} className="kicker">{s.category.short}</Link>}
                  <h3 className="hl hl-md">
                    <Link href={s.path} className="card__link">{s.title}</Link>
                  </h3>
                  <div className="opinion-card__by">
                    <span className="avatar">
                      {s.author.avatar ? <img src={s.author.avatar} alt="" width={40} height={40} loading="lazy" /> : initials(s.author.name)}
                    </span>
                    <span>{s.author.name}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )
    case 'grid':
      return (
        <section className={`container section pl-${pillar}`}>
          {head}
          <div className="grid grid-4">
            {stories.map((s) => (
              <StoryCard key={s.id} story={s} now={now} size="md" excerpt={false} sizes="(min-width: 900px) 300px, 90vw" />
            ))}
          </div>
        </section>
      )
    case 'scroller':
      return (
        <section className={`container section pl-${pillar}`}>
          {head}
          <div className="scroller" tabIndex={0} aria-label={`${sec.title} — ${t('swipe for more')}`}>
            {stories.map((s) => (
              <StoryCard key={s.id} story={s} now={now} size="sm" ratio="tall" sizes="300px" />
            ))}
          </div>
        </section>
      )
    case 'ranked':
      return (
        <section className={`container section pl-${pillar}`}>
          {head}
          <ol className="ranked">
            {stories.map((s) => (
              <li key={s.id} className="card">
                <div className="card__body">
                  <h3 className="hl hl-lg"><Link href={s.path} className="card__link">{s.title}</Link></h3>
                  {s.excerpt && <p className="card__excerpt">{s.excerpt}</p>}
                  <Meta story={s} now={now} />
                </div>
                <StoryImage image={s.image} sizes="120px" />
              </li>
            ))}
          </ol>
        </section>
      )
    case 'tinted':
      return (
        <div className={`band band--tint pl-${pillar}`}>
          <section className="container section">
            {head}
            <div className="feature">
              <StoryCard story={first} now={now} size="xl" excerpt ratio="wide" sizes="(min-width: 900px) 640px, 100vw" />
              <div className="stack stack-divided">
                {rest.map((s) => (
                  <StoryCard key={s.id} story={s} now={now} variant="row" size="md" />
                ))}
              </div>
            </div>
          </section>
        </div>
      )
    case 'media':
      return (
        <div className="band band--dark">
          <section className="container section">
            {head}
            <div className="scroller" tabIndex={0} aria-label={`${sec.title} — ${t('swipe for more')}`}>
              {stories.map((s) => (
                <Link key={s.id} href={s.path} className={`tile ${pillarClass(s)}`}>
                  <StoryImage image={s.image} sizes="300px" video />
                  <span className="tile__body">
                    {s.category && <span className="kicker">{s.category.short}</span>}
                    <span className="hl hl-sm">{s.title}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      )
  }
}

/* ---------------------------------------------------------------- columns (regional / duo / trio) */
export function Columns({ title, cols, now, compact = false }: { title?: string; cols: { title: string; cat?: Category; stories: Story[] }[]; now: number; compact?: boolean }) {
  const visible = cols.filter((c) => c.stories.length)
  if (!visible.length) return null
  return (
    <section className="container section">
      {title && <SectionHead title={title} />}
      <div className={`grid ${visible.length >= 3 ? 'grid-3' : 'grid-2'}`}>
        {visible.map((c) => (
          <div key={c.title} className={`pl-${c.cat?.pillar ?? 'news'}`}>
            <h3 className="col-title">
              {c.cat ? <Link href={c.cat.path}>{c.title}</Link> : c.title}
              {c.cat && <Link href={c.cat.path} style={{ fontSize: '0.75rem' }}>{t('More →')}</Link>}
            </h3>
            <div className="stack stack-divided">
              {c.stories.map((s, i) =>
                i === 0 && !compact ? (
                  <StoryCard key={s.id} story={s} now={now} size="md" ratio="wide" kicker={false} sizes="(min-width: 900px) 400px, 90vw" />
                ) : (
                  <StoryCard key={s.id} story={s} now={now} variant={compact ? 'text' : 'row'} size="xs" kicker={false} />
                ),
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- topics & explore (internal linking) */
export function TopicsBlock({ tags, cats, title = 'Explore The Azadi Times', href: more }: { tags: Tag[]; cats: { cat: Category; kids: Category[] }[]; title?: string; href?: string | null }) {
  return (
    <section className="container section" aria-labelledby="explore">
      <SectionHead title={title} href={more === undefined ? '/topics/' : more ?? undefined} more="All topics" />
      <h3 id="explore" className="sr-only">{t('Popular topics')}</h3>
      <ul className="chips" style={{ marginBottom: 32 }}>
        {tags.map((t) => (
          <li key={t.id}>
            <Link href={t.path} className="chip">
              {t.name} <small>{t.count}</small>
            </Link>
          </li>
        ))}
      </ul>
      <div className="explore">
        {cats.map(({ cat, kids }) => (
          <div key={cat.id} className={`pl-${cat.pillar}`}>
            <h3><Link href={cat.path}>{cat.short}</Link></h3>
            {kids.length > 0 && (
              <ul>
                {kids.map((k) => (
                  <li key={k.id}><Link href={k.path}>{k.short}</Link></li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
