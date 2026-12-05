import Link from '@/components/Link'
import { navSections } from '@/config/sections'
import { site } from '@/config/site'
import { formatLongDate, formatShortDate } from '@/lib/format'
import type { CategoryIndex } from '@/lib/wp'
import type { Tag } from '@/lib/types'
import { SearchIcon } from './Icons'
import { Wordmark } from './Story'
import { AccountLink, MenuDrawer, SecNav, ThemeToggle } from './client/HeaderClient'

export function SiteHeader({ idx, trending }: { idx: CategoryIndex | null; trending: Tag[] }) {
  const nav = navSections
    .map((n) => ({ ...n, cat: idx?.bySlug.get(n.slug) }))
    .filter((n) => n.cat)
  // Drawer: every top-level category with its children
  const groups = (idx?.list ?? [])
    .filter((c) => c.parent === 0 && !['uncategorized', 'uncategorized-en', 'featured'].includes(c.slug))
    .map((c) => ({ cat: c, kids: idx!.children(c.id).flatMap((k) => [k, ...idx!.children(k.id)]) }))
    .sort((a, b) => b.cat.count + b.kids.length * 50 - (a.cat.count + a.kids.length * 50))

  return (
    <>
    <header>
      <a href="#main" className="skip-link">Skip to content</a>
      <div className="topbar">
        <div className="container">
          <div className="topbar__left">
            <span className="topbar__edition"><span className="topbar__date-long">{formatLongDate(new Date())}</span><span className="topbar__date-short">{formatShortDate(new Date())}</span></span>
            <Link href={`/${site.pages.live}/`} className="topbar__hide-sm">Live updates</Link>
            <Link href="/latest/" className="topbar__hide-sm">Latest news</Link>
          </div>
          <div className="topbar__right">
            <Link href={`/${site.pages.newsletter}/`} className="topbar__hide-sm">Newsletters</Link>
            <Link href={`/${site.pages.submitStory}/`} className="topbar__hide-sm">Submit a story</Link>
            <Link href="/membership/" className="topbar__sub">★ Premium</Link>
            <a href="/urdu/" lang="ur" dir="rtl" className="topbar__lang">اردو</a>
            <AccountLink />
          </div>
        </div>
      </div>

      <div className="masthead">
        <div className="container">
          <div className="masthead__side">
            <MenuDrawer>
              <form action="/search/" className="drawer__search" role="search">
                <label htmlFor="drawer-q" className="sr-only">Search The Azadi Times</label>
                <input id="drawer-q" name="q" type="search" className="input" placeholder="Search news, people, places" />
                <button className="btn btn-red" type="submit">Search</button>
              </form>
              <div className="drawer__group">
                <ul className="drawer__links">
                  <li><Link href="/">Home</Link></li>
                  <li><Link href="/latest/">Latest</Link></li>
                  <li><Link href={`/${site.pages.live}/`}>Live</Link></li>
                  <li><Link href="/topics/">All topics</Link></li>
                  <li><a href="/urdu/" lang="ur">اردو ایڈیشن</a></li>
                </ul>
              </div>
              {groups.map(({ cat, kids }) => (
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
              ))}
              <div className="drawer__group">
                <ul className="drawer__links">
                  <li><Link href="/account/join/">Create free account</Link></li>
                  <li><Link href={`/${site.pages.newsletter}/`}>Newsletters</Link></li>
                  <li><Link href={`/${site.pages.about}/`}>About us</Link></li>
                  <li><Link href={`/${site.pages.contact}/`}>Contact</Link></li>
                </ul>
              </div>
            </MenuDrawer>
          </div>

          <div className="masthead__brand">
            <Wordmark />
            <p className="masthead__tagline">{site.tagline}</p>
          </div>

          <div className="masthead__side masthead__side--end">
            <Link href="/account/join/" className="btn btn-ghost btn-sm masthead__join">Join free</Link>
            <Link href="/membership/" className="btn btn-red btn-sm masthead__sub">★ Go Premium</Link>
            <Link href="/search/" className="icon-btn masthead__search" aria-label="Search">
              <SearchIcon />
            </Link>
            {/* theme switch always sits in the far corner */}
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>

      <SecNav mini={<Wordmark size="sm" />}>
        <ul className="secnav__list">
          <li><Link href="/" className="secnav__link">Home</Link></li>
          <li><Link href="/latest/" className="secnav__link">Latest</Link></li>
          {nav.map((n) => (
            <li key={n.slug} className={`pl-${n.cat!.pillar}`}>
              <Link href={n.cat!.path} className="secnav__link">{n.label}</Link>
            </li>
          ))}
        </ul>
      </SecNav>

      {trending.length > 0 && (
        <div className="trending">
          <div className="container">
            <span className="trending__label"><span className="live-dot" aria-hidden="true" />Trending</span>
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
