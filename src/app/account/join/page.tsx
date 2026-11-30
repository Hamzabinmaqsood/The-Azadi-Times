import type { Metadata } from 'next'
import Link from '@/components/Link'
import { site } from '@/config/site'
import { AuthForm } from '@/components/client/Forms'
import { CheckIcon } from '@/components/Icons'

export const metadata: Metadata = {
  title: 'Create a free account',
  description: `Join ${site.name}: comment on stories and get the Daily Briefing newsletter.`,
  robots: { index: false, follow: true },
}

export default function JoinPage() {
  return (
    <div className="container">
      <div className="auth">
        <h1>Join The Azadi Times</h1>
        <p className="auth__sub">Free forever. It takes 20 seconds.</p>
        <ul className="cta__perks" style={{ margin: '0 0 22px', color: 'var(--ink-2)' }}>
          <li><CheckIcon /> Comment and join the conversation</li>
          <li><CheckIcon /> The Daily Briefing in your inbox</li>
          <li><CheckIcon /> Support independent Kashmir journalism</li>
        </ul>
        <AuthForm mode="join" />
        <p className="auth__alt">
          By joining you agree to our <Link href={`/${site.pages.terms}/`}>terms</Link> and <Link href={`/${site.pages.privacy}/`}>privacy policy</Link>.
        </p>
        <p className="auth__alt">
          Already have an account? <Link href="/account/signin/">Sign in</Link>
        </p>
      </div>
    </div>
  )
}
