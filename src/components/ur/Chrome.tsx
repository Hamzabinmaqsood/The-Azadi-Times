/** Header and footer of the Urdu edition (right-to-left). Same design system as the English site. */
import Link from '@/components/Link'
import { site } from '@/config/site'
import { ur } from '@/config/urdu'
import { formatLongDate, formatShortDate } from '@/lib/format'
import type { Category, Tag } from '@/lib/types'
import type { UrCategoryIndex } from '@/lib/wp-ur'
import { SearchIcon, socialIcon } from '../Icons'
import { Wordmark } from '../Story'
import { AccountLink, MenuDrawer, SecNav, ThemeToggle } from '../client/HeaderClient'

const visible = (c: Category) => c.count > 0 && !ur.hidden.includes(c.slug) && !ur.hidden.includes(c.name)

/** Top-level sections, biggest first. */
export function urSections(idx: UrCategoryIndex | null) {
  return (idx?.list ?? []).filter((c) => c.parent === 0 && visible(c)).sort((a, b) => b.count - a.count)
}

export function UrHeader({ idx, trending }: { idx: UrCategoryIndex | null; trending: Tag[] }) {
  const sections = urSections(idx)
  return (
    <>
      <header>
        <a href="#main" className="skip-link">مواد پر جائیں</a>
        <div className="topbar">
          <div className="container">
            <div className="topbar__left">
              <span className="topbar__edition"><span className="topbar__date-long">{formatLongDate(new Date())}</span><span className="topbar__date-short">{formatShortDate(new Date())}</span></span>
              <Link href="/urdu/latest/" className="topbar__hide-sm">تازہ ترین خبریں</Link>
            </div>
            <div className="topbar__right">
              <Link href={`/${site.pages.newsletter}/`} className="topbar__hide-sm">نیوز لیٹر</Link>
              <a href="/" lang="en" dir="ltr" className="topbar__lang">English</a>
              <AccountLink lang="ur" />
            </div>
          </div>
        </div>

        <div className="masthead">
          <div className="container">
            <div className="masthead__side">
              <MenuDrawer label="مینو" title="اقسام" close="مینو بند کریں">
                <form action="/urdu/search/" className="drawer__search" role="search">
                  <label htmlFor="drawer-q" className="sr-only">تلاش کریں</label>
                  <input id="drawer-q" name="q" type="search" className="input" placeholder="خبریں، شخصیات، مقامات تلاش کریں" />
                  <button className="btn btn-red" type="submit">تلاش</button>
                </form>
                <div className="drawer__group">
                  <ul className="drawer__links">
                    <li><Link href="/urdu/">سرورق</Link></li>
                    <li><Link href="/urdu/latest/">تازہ ترین</Link></li>
                    <li><a href="/" lang="en">English edition</a></li>
                  </ul>
                </div>
                {sections.map((cat) => {
                  const kids = idx!.children(cat.id).filter(visible)
                  return (
                    <div key={cat.id} className={`drawer__group pl-${cat.pillar}`}>
                      <h3><Link href={cat.path}>{cat.short}</Link></h3>
                      {kids.length > 0 && (
                        <ul className="drawer__links">
                          {kids.map((k) => (
                            <li key={k.id}><Link href={k.path}>{k.short}</Link></li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )
                })}
              </MenuDrawer>
            </div>

            <div className="masthead__brand">
              <Wordmark />
              <p className="masthead__tagline">{ur.tagline}</p>
            </div>

            <div className="masthead__side masthead__side--end">
              <Link href="/membership/" className="btn btn-red btn-sm masthead__sub">★ پریمیم</Link>
              <Link href="/urdu/search/" className="icon-btn masthead__search" aria-label="تلاش">
                <SearchIcon />
              </Link>
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      <SecNav mini={<Wordmark size="sm" />} labels={{ nav: 'اقسام', prev: 'پیچھے', next: 'آگے' }}>
        <ul className="secnav__list">
          <li><Link href="/urdu/" className="secnav__link">سرورق</Link></li>
          <li><Link href="/urdu/latest/" className="secnav__link">تازہ ترین</Link></li>
          {sections.map((c) => (
            <li key={c.id} className={`pl-${c.pillar}`}>
              <Link href={c.path} className="secnav__link">{c.short}</Link>
            </li>
          ))}
          <li><a href="/" lang="en" className="secnav__link">English</a></li>
        </ul>
      </SecNav>

      {trending.length > 0 && (
        <div className="trending">
          <div className="container">
            <span className="trending__label"><span className="live-dot" aria-hidden="true" />مقبول</span>
            <ul className="trending__list">
              {trending.map((t) => (
                <li key={t.id}><Link href={t.path}>{t.name}</Link></li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}

export function UrFooter({ idx }: { idx: UrCategoryIndex | null }) {
  const sections = urSections(idx)
  const half = Math.ceil(sections.length / 2)
  const page = (key: keyof typeof site.pages, label: string) => ({ href: `/${site.pages[key]}/`, label })
  const cols = [
    { title: 'خبریں', links: [{ href: '/urdu/latest/', label: 'تازہ ترین' }, ...sections.slice(0, half).map((c) => ({ href: c.path, label: c.short }))] },
    { title: 'مزید', links: sections.slice(half).map((c) => ({ href: c.path, label: c.short })) },
    { title: 'دی آزادی ٹائمز', links: [page('about', 'ہمارے بارے میں'), page('contact', 'رابطہ'), page('advertise', 'اشتہار دیں'), page('submitStory', 'خبر بھیجیں'), page('newsletter', 'نیوز لیٹر'), { href: '/', label: 'English edition' }] },
  ]
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top footer__top--ur">
          <div className="footer__brand">
            <div>
              <Wordmark size="md" onDark />
              <p style={{ marginTop: 10, maxWidth: '52ch' }}>{ur.description}</p>
            </div>
            <div className="footer__social">
              {site.social.map((s) => {
                const Icon = socialIcon[s.name]
                return (
                  <a key={s.name} href={s.url} target="_blank" rel="noopener me" aria-label={`دی آزادی ٹائمز — ${s.name}`}>
                    {Icon ? <Icon /> : s.name}
                  </a>
                )
              })}
            </div>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <h2>{c.title}</h2>
              <ul>
                {c.links.map((l) => (
                  <li key={l.href}><Link href={l.href}>{l.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} {ur.name}۔ جملہ حقوق محفوظ ہیں۔</span>
          <nav className="footer__legal" aria-label="قانونی">
            <Link href={`/${site.pages.privacy}/`}>رازداری کی پالیسی</Link>
            <Link href={`/${site.pages.terms}/`}>شرائط و ضوابط</Link>
            <Link href={`/${site.pages.ethics}/`}>ضابطہ اخلاق</Link>
            <a href="/urdu/feed/">RSS</a>
            <a href="/urdu/sitemap.xml">سائٹ میپ</a>
          </nav>
        </div>
      </div>
    </footer>
  )
}
