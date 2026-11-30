import type { Metadata } from 'next'
import Link from '@/components/Link'
import { getPosts, getTopTags, safe } from '@/lib/wp'
import { StoryCard } from '@/components/Story'
import { Pagination } from '@/components/Blocks'

export const metadata: Metadata = {
  title: 'Search',
  robots: { index: false, follow: true },
  alternates: { canonical: '/search/' },
}

type Props = { searchParams: Promise<{ q?: string; page?: string }> }

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams
  const q = (sp.q || '').trim().slice(0, 120)
  const page = Math.max(1, Number(sp.page) || 1)
  const [results, tags] = await Promise.all([
    q ? safe(getPosts({ search: q, perPage: 18, page }), { items: [], total: 0, totalPages: 0 }) : null,
    safe(getTopTags(20), []),
  ])
  const now = Date.now()
  return (
    <div className="container">
      <header className="page-head" style={{ borderBottom: 0 }}>
        <h1>{q ? <>Results for “{q}”</> : 'Search The Azadi Times'}</h1>
        <form action="/search/" role="search" className="search-form" style={{ margin: '20px 0 0', maxWidth: 680 }}>
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" type="search" defaultValue={q} className="input" placeholder="Search news, people, places…" autoFocus={!q} />
          <button className="btn btn-red" type="submit">Search</button>
        </form>
        {results && <p className="meta" style={{ marginTop: 12 }}>{results.total} {results.total === 1 ? 'result' : 'results'}</p>}
      </header>
      {results && results.items.length > 0 && (
        <div className="grid grid-3">
          {results.items.map((s) => (
            <StoryCard key={s.id} story={s} now={now} size="sm" as="h2" excerpt sizes="(min-width: 1000px) 380px, 90vw" />
          ))}
        </div>
      )}
      {results && results.totalPages > 1 && (
        <nav className="pagination" aria-label="Pagination">
          {page > 1 && <Link href={`/search/?q=${encodeURIComponent(q)}&page=${page - 1}`}>← Previous</Link>}
          <span aria-current="page">{page}</span>
          {page < results.totalPages && <Link href={`/search/?q=${encodeURIComponent(q)}&page=${page + 1}`}>Next →</Link>}
        </nav>
      )}
      {(!results || !results.items.length) && (
        <section className="section">
          <h2 className="hl hl-lg" style={{ marginBottom: 16 }}>{results ? 'Nothing found — try one of these topics' : 'Popular topics'}</h2>
          <ul className="chips">
            {tags.map((t) => (
              <li key={t.id}><Link href={t.path} className="chip">{t.name}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
