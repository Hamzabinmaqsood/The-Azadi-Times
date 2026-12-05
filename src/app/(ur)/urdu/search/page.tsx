import type { Metadata } from 'next'
import Link from '@/components/Link'
import { setLang } from '@/lib/i18n'
import { getUrPosts, getUrTopTags, safe } from '@/lib/wp-ur'
import { StoryCard } from '@/components/Story'

export const metadata: Metadata = {
  title: 'تلاش',
  robots: { index: false, follow: true },
  alternates: { canonical: '/urdu/search/' },
}

type Props = { searchParams: Promise<{ q?: string; page?: string }> }

export default async function UrduSearch({ searchParams }: Props) {
  setLang('ur')
  const sp = await searchParams
  const q = (sp.q || '').trim().slice(0, 120)
  const page = Math.max(1, Number(sp.page) || 1)
  const [results, tags] = await Promise.all([
    q ? safe(getUrPosts({ search: q, perPage: 18, page }), { items: [], total: 0, totalPages: 0 }) : null,
    safe(getUrTopTags(20), []),
  ])
  setLang('ur')
  const now = Date.now()
  const link = (n: number) => `/urdu/search/?q=${encodeURIComponent(q)}&page=${n}`
  return (
    <div className="container">
      <header className="page-head" style={{ borderBottom: 0 }}>
        <h1>{q ? <>«{q}» کے نتائج</> : 'دی آزادی ٹائمز میں تلاش کریں'}</h1>
        <form action="/urdu/search/" role="search" className="search-form" style={{ margin: '20px 0 0', maxWidth: 680 }}>
          <label htmlFor="q" className="sr-only">تلاش</label>
          <input id="q" name="q" type="search" defaultValue={q} className="input" placeholder="خبریں، شخصیات، مقامات…" autoFocus={!q} />
          <button className="btn btn-red" type="submit">تلاش</button>
        </form>
        {results && <p className="meta" style={{ marginTop: 12 }}>{results.total} نتائج</p>}
      </header>
      {results && results.items.length > 0 && (
        <div className="grid grid-3">
          {results.items.map((s) => (
            <StoryCard key={s.id} story={s} now={now} size="sm" as="h2" excerpt sizes="(min-width: 1000px) 380px, 90vw" />
          ))}
        </div>
      )}
      {results && results.totalPages > 1 && (
        <nav className="pagination" aria-label="صفحات">
          {page > 1 && <Link href={link(page - 1)}>→ پچھلا</Link>}
          <span aria-current="page">{page}</span>
          {page < results.totalPages && <Link href={link(page + 1)}>اگلا ←</Link>}
        </nav>
      )}
      {(!results || !results.items.length) && (
        <section className="section">
          <h2 className="hl hl-lg" style={{ marginBottom: 16 }}>{results ? 'کچھ نہیں ملا — یہ موضوعات دیکھیں' : 'مقبول موضوعات'}</h2>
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
