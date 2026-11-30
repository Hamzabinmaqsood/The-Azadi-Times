import Link from '@/components/Link'
import { site } from '@/config/site'
import type { CategoryIndex } from '@/lib/wp'
import { socialIcon } from './Icons'
import { Wordmark } from './Story'

export function SiteFooter({ idx }: { idx: CategoryIndex | null }) {
  const cat = (slug: string, label?: string) => {
    const c = idx?.bySlug.get(slug)
    return c ? { href: c.path, label: label ?? c.name } : null
  }
  const page = (key: keyof typeof site.pages, label: string) => ({ href: `/${site.pages[key]}/`, label })
  const cols: { title: string; links: ({ href: string; label: string } | null)[] }[] = [
    { title: 'News', links: [cat('kashmir'), cat('jkjaac-public-rights-movement', 'JKJAAC'), cat('politics'), cat('human-rights'), cat('gilgit-baltistan'), cat('ladakh'), cat('world'), { href: '/latest/', label: 'Latest' }] },
    { title: 'Opinion', links: [cat('opinion'), cat('editorial', 'Editorials'), cat('analysis'), cat('articles')] },
    { title: 'Living', links: [cat('culture'), cat('travel-tourism', 'Travel'), cat('history'), cat('education'), cat('health'), cat('food'), cat('sports', 'Sport')] },
    { title: 'More', links: [cat('environment'), cat('business'), cat('technology'), cat('multimedia'), cat('islamic-world'), { href: '/topics/', label: 'All topics' }] },
    { title: 'The Azadi Times', links: [page('about', 'About us'), page('contact', 'Contact'), page('advertise', 'Advertise'), page('jobs', 'Jobs & careers'), page('submitStory', 'Submit a story'), page('newsletter', 'Newsletters'), { href: '/account/join/', label: 'Create account' }] },
  ]
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <div>
              <Wordmark size="md" onDark />
              <p style={{ marginTop: 10, maxWidth: '52ch' }}>{site.description}</p>
            </div>
            <div className="footer__social">
              {site.social.map((s) => {
                const Icon = socialIcon[s.name]
                return (
                  <a key={s.name} href={s.url} target="_blank" rel="noopener me" aria-label={`The Azadi Times on ${s.name}`}>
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
                {c.links.filter(Boolean).map((l) => (
                  <li key={l!.href}><Link href={l!.href}>{l!.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} {site.name}. All rights reserved.</span>
          <nav className="footer__legal" aria-label="Legal">
            <Link href={`/${site.pages.privacy}/`}>Privacy policy</Link>
            <Link href={`/${site.pages.terms}/`}>Terms of service</Link>
            <Link href={`/${site.pages.corrections}/`}>Corrections</Link>
            <Link href={`/${site.pages.ethics}/`}>Ethics guidelines</Link>
            <Link href={`/${site.pages.adPolicy}/`}>Advertising policy</Link>
            <a href="/feed/">RSS</a>
            <a href="/sitemap_index.xml">Sitemap</a>
          </nav>
        </div>
      </div>
    </footer>
  )
}
