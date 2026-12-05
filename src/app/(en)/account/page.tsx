import type { Metadata } from 'next'
import Link from '@/components/Link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { fetchMe, fromWp, readSession, SESSION_COOKIE, type SavedStory } from '@/lib/auth'
import { safeNext } from '@/lib/nav'
import { site } from '@/config/site'
import { formatDate, initials } from '@/lib/format'
import { getMembership } from '@/lib/wp'
import { NewsletterForm, SignOutButton } from '@/components/client/Forms'
import { PREMIUM_PERKS } from '@/components/AuthAside'

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ welcome?: string; next?: string }> }

export default async function AccountPage({ searchParams }: Props) {
  const s = await readSession((await cookies()).get(SESSION_COOKIE)?.value)
  if (!s) redirect('/account/signin/')
  const sp = await searchParams
  const [me, m] = await Promise.all([fetchMe(s.id).catch(() => null), getMembership()])
  const user = me?.user ? fromWp(me.user) : s
  const saved: SavedStory[] = me?.saved ?? []
  const premium = user.plan === 'premium'
  const next = sp.next ? safeNext(sp.next) : null
  const pending = (me?.payments ?? []).find((x) => x.status === 'pending')
  const rejected = !pending && me?.payments?.[0]?.status === 'rejected' ? me.payments[0] : null

  return (
    <div className="container">
      <div className="account">
        {sp.welcome && (
          <div className="welcome">
            <p className="kicker">Welcome to The Azadi Times</p>
            <h2>Your free account is ready, {user.name.split(' ')[0]} 🎉</h2>
            <p>You can now listen to articles, save stories for later and read {m.free_premium_reads} Premium stories a month.</p>
            {next && next !== '/account/' && <a className="btn btn-red" href={next}>Continue reading →</a>}
          </div>
        )}

        <header className="account__head">
          <span className="avatar avatar--lg">{user.avatar ? <img src={user.avatar} alt="" width={72} height={72} /> : initials(user.name)}</span>
          <div>
            <h1>{user.name}</h1>
            <p className="auth__sub" style={{ margin: 0 }}>{user.email}</p>
          </div>
          <span className={`plan-badge${premium ? ' plan-badge--premium' : ''}`}>{premium ? '★ Premium member' : 'Free account'}</span>
        </header>

        {pending && (
          <p className="account__notice">⏳ Your payment of <strong>{pending.amount}</strong> ({pending.plan}) is being checked — Premium switches on as soon as it is confirmed.</p>
        )}
        {rejected && (
          <p className="account__notice account__notice--err">We could not confirm your last payment ({rejected.amount}). Please check your email or <a href="/membership/#pay">send the receipt again</a>.</p>
        )}

        <div className="account__grid">
          <section className="account__card">
            {premium ? (
              <>
                <h2 className="hl hl-md">Azadi Premium</h2>
                <p>Thank you for supporting independent journalism. Your membership runs until <strong>{formatDate(new Date((user.planExpires ?? 0) * 1000).toISOString())}</strong>.</p>
                <ul className="perks perks--compact">{PREMIUM_PERKS.slice(0, 3).map(([t]) => <li key={t}><span className="perks__star">★</span><span>{t}</span></li>)}</ul>
                <a href="/membership/#pay" className="kicker">Renew or extend →</a>
              </>
            ) : (
              <>
                <h2 className="hl hl-md">Go Premium</h2>
                <p>No ads, unlimited Premium stories and the weekly Kashmir Brief — from <strong>{m.price_monthly}</strong> a month.</p>
                {m.free_premium_reads > 0 && <p className="meta">Free Premium reads left this month: <strong>{me?.reads_left ?? m.free_premium_reads}</strong> of {m.free_premium_reads}</p>}
                <a href="/membership/" className="btn btn-red">See membership</a>
              </>
            )}
          </section>

          <section className="account__card">
            <h2 className="hl hl-md">The Daily Briefing</h2>
            <p className="auth__sub">Kashmir’s most important stories every morning.</p>
            <NewsletterForm source="account" buttonLabel="Subscribe" />
          </section>
        </div>

        <section className="account__saved">
          <h2 className="hl hl-md">Saved stories <span className="meta">({saved.length})</span></h2>
          {saved.length ? (
            <ul className="saved-list">
              {saved.slice(0, 60).map((x) => (
                <li key={x.path}>
                  {x.image ? <img src={x.image} alt="" width={96} height={64} loading="lazy" /> : <span className="saved-list__ph" />}
                  <div>
                    <a href={x.path} className="hl hl-xs" lang={x.path.startsWith('/urdu/') ? 'ur' : undefined} dir={x.path.startsWith('/urdu/') ? 'rtl' : undefined}>{x.title}</a>
                    <span className="meta">Saved {formatDate(new Date(x.at * 1000).toISOString())}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="meta">Tap <strong>Save</strong> on any story to read it later — on any device.</p>
          )}
        </section>

        <div className="account__foot">
          <Link href="/" className="kicker">← Back to the news</Link>
          <SignOutButton />
        </div>
        <p className="meta" style={{ marginTop: 16 }}>
          Need to change your password or delete your account? <Link href={`/${site.pages.contact}/`} style={{ textDecoration: 'underline' }}>Contact us</Link>.
        </p>
      </div>
    </div>
  )
}
