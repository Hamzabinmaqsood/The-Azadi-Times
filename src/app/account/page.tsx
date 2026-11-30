import type { Metadata } from 'next'
import Link from '@/components/Link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SESSION_COOKIE, readSession } from '@/lib/auth'
import { site } from '@/config/site'
import { initials } from '@/lib/format'
import { NewsletterForm, SignOutButton } from '@/components/client/Forms'

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } }

export default async function AccountPage() {
  const user = await readSession((await cookies()).get(SESSION_COOKIE)?.value)
  if (!user) redirect('/account/signin/')
  return (
    <div className="container">
      <div className="auth" style={{ maxWidth: 640 }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <span className="avatar avatar--lg">{user.avatar ? <img src={user.avatar} alt="" width={72} height={72} /> : initials(user.name)}</span>
          <div>
            <h1>Hi, {user.name.split(' ')[0]}</h1>
            <p className="auth__sub" style={{ margin: 0 }}>{user.email}</p>
          </div>
        </div>
        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '24px 0' }} />
        <h2 className="hl hl-md">The Daily Briefing</h2>
        <p className="auth__sub">Get the morning newsletter in your inbox.</p>
        <NewsletterForm source="account" buttonLabel="Subscribe" />
        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '24px 0' }} />
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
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
