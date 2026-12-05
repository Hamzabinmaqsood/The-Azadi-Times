import Link from '@/components/Link'
import { setLang } from '@/lib/i18n'
import { getUrPosts, safe } from '@/lib/wp-ur'
import { StoryCard } from '@/components/Story'

export default async function UrduNotFound() {
  setLang('ur')
  const latest = await safe(getUrPosts({ perPage: 4 }), { items: [], total: 0, totalPages: 0 })
  setLang('ur')
  const now = Date.now()
  return (
    <div className="container">
      <div className="empty">
        <div className="empty__code" aria-hidden="true">404</div>
        <h1>یہ صفحہ نہیں مل سکا</h1>
        <p>ہو سکتا ہے لنک پرانا یا غلط ہو۔ تلاش کریں یا نیچے تازہ ترین خبریں پڑھیں۔</p>
        <form action="/urdu/search/" role="search" className="search-form">
          <label htmlFor="nf-q" className="sr-only">تلاش</label>
          <input id="nf-q" name="q" type="search" className="input" placeholder="دی آزادی ٹائمز میں تلاش کریں" />
          <button className="btn btn-red" type="submit">تلاش</button>
        </form>
        <p style={{ marginTop: 16 }}><Link href="/urdu/" className="kicker">سرورق پر واپس جائیں ←</Link></p>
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
