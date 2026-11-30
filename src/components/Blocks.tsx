import Link from '@/components/Link'
import { site } from '@/config/site'
import { ldJson } from '@/lib/seo'
import { CheckIcon } from './Icons'
import { NewsletterForm } from './client/Forms'

export function JsonLd({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(data) }} />
}

/** Raw JSON-LD string from Rank Math (already JSON). */
export function RawJsonLd({ json }: { json: string }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json.replace(/<\/script/gi, '<\\/script') }} />
}

export function NewsletterCTA({ source, compact = false }: { source: string; compact?: boolean }) {
  return (
    <div className="cta cta--red">
      <div>
        <h2 className="cta__title">The Daily Briefing</h2>
        <p className="cta__text">The most important stories from Kashmir and beyond, in your inbox every morning. Free, in five minutes.</p>
        {!compact && (
          <ul className="cta__perks">
            <li><CheckIcon /> Top Kashmir, GB &amp; world headlines</li>
            <li><CheckIcon /> Breaking-news alerts when it matters</li>
            <li><CheckIcon /> No spam — unsubscribe with one click</li>
          </ul>
        )}
      </div>
      <div>
        <NewsletterForm source={source} />
        <p className="signup-note">
          By signing up you agree to our <Link href={`/${site.pages.privacy}/`}>privacy policy</Link>.
        </p>
      </div>
    </div>
  )
}

export function JoinCTA() {
  return (
    <div className="cta cta--ink">
      <div>
        <h2 className="cta__title">Join The Azadi Times — it’s free</h2>
        <p className="cta__text">Create an account to comment on stories, get the newsletter and help keep independent Kashmir journalism alive.</p>
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Link href="/account/join/" className="btn btn-red">Create free account</Link>
        <Link href="/account/signin/" className="btn btn-light">Sign in</Link>
      </div>
    </div>
  )
}

export function Pagination({ base, page, totalPages }: { base: string; page: number; totalPages: number }) {
  if (totalPages <= 1) return null
  const href = (n: number) => (n === 1 ? base : `${base}page/${n}/`)
  const nums = new Set([1, page - 1, page, page + 1, totalPages].filter((n) => n >= 1 && n <= totalPages))
  const list = [...nums].sort((a, b) => a - b)
  return (
    <nav className="pagination" aria-label="Pagination">
      {page > 1 && <Link href={href(page - 1)} rel="prev">← Newer</Link>}
      {list.map((n, i) => (
        <span key={n} style={{ display: 'contents' }}>
          {i > 0 && n - list[i - 1] > 1 && <span aria-hidden="true">…</span>}
          {n === page ? <span aria-current="page">{n}</span> : <Link href={href(n)}>{n}</Link>}
        </span>
      ))}
      {page < totalPages && <Link href={href(page + 1)} rel="next">Older →</Link>}
    </nav>
  )
}

export function Crumbs({ items }: { items: { name: string; path: string }[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="crumbs">
        {items.map((it, i) => (
          <li key={it.path}>{i === items.length - 1 ? <span aria-current="page">{it.name}</span> : <Link href={it.path}>{it.name}</Link>}</li>
        ))}
      </ol>
    </nav>
  )
}
