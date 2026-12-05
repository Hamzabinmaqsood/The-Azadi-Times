import type { Metadata } from 'next'
import Link from '@/components/Link'
import { site } from '@/config/site'
import { AuthForm } from '@/components/client/Forms'
import { safeNext } from '@/lib/nav'
import { GoogleButton } from '@/components/client/Members'
import { BotFieldsNote, JoinBenefits } from '@/components/AuthAside'

export const metadata: Metadata = {
  title: 'Create your free Azadi account',
  description: `Join ${site.name} free: listen to articles, save stories, read Premium stories every month and get the Daily Briefing.`,
  robots: { index: false, follow: true },
}

type Props = { searchParams: Promise<{ next?: string }> }

export default async function JoinPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next || '/account/')
  return (
    <div className="container">
      <div className="auth auth--split">
        <div>
          <h1>Create your free account</h1>
          <p className="auth__sub">Free forever. It takes 20 seconds.</p>
          <GoogleButton next={next} text="signup_with" />
          <AuthForm mode="join" next={next} />
          <p className="auth__alt">
            By joining you agree to our <Link href={`/${site.pages.terms}/`}>terms</Link> and <Link href={`/${site.pages.privacy}/`}>privacy policy</Link>.
          </p>
          <p className="auth__alt">
            Already have an account? <Link href={`/account/signin/?next=${encodeURIComponent(next)}`}>Sign in</Link>
          </p>
          <BotFieldsNote />
        </div>
        <JoinBenefits />
      </div>
    </div>
  )
}
