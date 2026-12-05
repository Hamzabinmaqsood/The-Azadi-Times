import Link from '@/components/Link'
import type { ReactNode } from 'react'
import type { Story, Tag } from '@/lib/types'
import { absoluteUrl } from '@/config/site'
import { breadcrumbLd, itemListLd } from '@/lib/seo'
import { Crumbs, JsonLd, NewsletterCTA, Pagination } from './Blocks'
import { StoryCard } from './Story'
import { AdSlot } from './client/Widgets'
import { t } from '@/lib/i18n'

export function parsePaging(segs: string[]): { base: string[]; page: number } {
  const n = segs.length
  if (n >= 2 && segs[n - 2] === 'page' && /^\d+$/.test(segs[n - 1])) return { base: segs.slice(0, -2), page: Math.max(1, parseInt(segs[n - 1], 10)) }
  return { base: segs, page: 1 }
}

export function ListingView({
  eyebrow,
  title,
  description,
  chips,
  crumbs,
  stories,
  page,
  totalPages,
  basePath,
  pillar = 'news',
  topTags = [],
  now,
  headExtra,
}: {
  eyebrow?: ReactNode
  title: string
  description?: string
  chips?: { label: string; href: string; current?: boolean }[]
  crumbs: { name: string; path: string }[]
  stories: Story[]
  page: number
  totalPages: number
  basePath: string
  pillar?: string
  topTags?: Tag[]
  now: number
  headExtra?: ReactNode
}) {
  const [first, ...rest] = stories
  const firstPage = page === 1
  return (
    <div className={`pl-${pillar}`}>
      <JsonLd data={[breadcrumbLd(crumbs), itemListLd(stories)]} />
      <header className="page-head">
        <div className="container">
          <Crumbs items={crumbs} />
          {eyebrow && <div className="page-head__eyebrow" style={{ marginTop: 14 }}>{eyebrow}</div>}
          <h1 style={{ marginTop: eyebrow ? 0 : 14 }}>
            {title}
            {page > 1 && <span style={{ color: 'var(--muted)', fontWeight: 500 }}> — {t('page')} {page}</span>}
          </h1>
          {description && firstPage && <p className="page-head__desc">{description}</p>}
          {headExtra}
          {chips && chips.length > 0 && (
            <ul className="chips">
              {chips.map((c) => (
                <li key={c.href}>
                  <Link href={c.href} className="chip" aria-current={c.current ? 'page' : undefined}>{c.label}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <div className="container listing">
        <div>
          {!first && <p className="meta">{t('No stories here yet.')}</p>}
          {first && firstPage && (
            <div className="feature" style={{ marginBottom: 36 }}>
              <StoryCard story={first} now={now} size="xl" as="h2" excerpt author ratio="wide" preload quality={75} sizes="(min-width: 1000px) 560px, 100vw" />
              <div className="stack stack-divided">
                {rest.slice(0, 4).map((s) => (
                  <StoryCard key={s.id} story={s} now={now} variant="row" size="sm" as="h2" />
                ))}
              </div>
            </div>
          )}
          <div className="grid grid-3">
            {(firstPage ? rest.slice(4) : stories).map((s, i) => (
              <StoryCard key={s.id} story={s} now={now} size="sm" as="h2" excerpt={i % 3 === 0} preload={!firstPage && i < 3} sizes="(min-width: 1000px) 280px, (min-width: 640px) 45vw, 90vw" />
            ))}
          </div>
          <Pagination base={basePath} page={page} totalPages={Math.min(totalPages, 500)} />
        </div>
        <aside className="listing__aside">
          <AdSlot kind="rect" />
          <NewsletterCTA source="listing" compact />
          {topTags.length > 0 && (
            <div>
              <h2 className="rail__title" style={{ marginBottom: 14 }}>{t('Trending topics')}</h2>
              <ul className="chips">
                {topTags.map((t) => (
                  <li key={t.id}><Link href={t.path} className="chip">{t.name}</Link></li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

export const listingCanonical = (basePath: string, page: number) => absoluteUrl(page > 1 ? `${basePath}page/${page}/` : basePath)
