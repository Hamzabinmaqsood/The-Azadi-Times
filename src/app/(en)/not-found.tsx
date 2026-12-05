import Link from '@/components/Link'
import { getPosts, safe } from '@/lib/wp'
import { StoryCard } from '@/components/Story'

export default async function NotFound() {
  const latest = await safe(getPosts({ perPage: 4 }), { items: [], total: 0, totalPages: 0 })
  const now = Date.now()
  return (
    <div className="container">
      <div className="empty">
        <div className="empty__code" aria-hidden="true">404</div>
        <h1>We couldn’t find that page</h1>
        <p>The link may be old or mistyped. Try searching, or read the latest stories below.</p>
        <form action="/search/" role="search" className="search-form">
          <label htmlFor="nf-q" className="sr-only">Search</label>
          <input id="nf-q" name="q" type="search" className="input" placeholder="Search The Azadi Times" />
          <button className="btn btn-red" type="submit">Search</button>
        </form>
        <p style={{ marginTop: 16 }}><Link href="/" className="kicker">← Back to the homepage</Link></p>
      </div>
      {latest.items.length > 0 && (
        <div className="grid grid-4">
          {latest.items.map((s) => (
            <StoryCard key={s.id} story={s} now={now} size="sm" sizes="(min-width: 900px) 300px, 90vw" />
          ))}
        </div>
      )}
    </div>
  )
}
