import type { Metadata } from 'next'
import Link from '@/components/Link'
import { WP_URL } from '@/config/site'
import { AuthForm } from '@/components/client/Forms'
import { safeNext } from '@/lib/nav'
import { GoogleButton } from '@/components/client/Members'
import { BotFieldsNote } from '@/components/AuthAside'

export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: true } }

type Props = { searchParams: Promise<{ next?: string }> }

export default async function SignInPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next || '/account/')
  return (
    <div className="container">
      <div className="auth">
        <h1>Sign in</h1>
        <p className="auth__sub">Welcome back to The Azadi Times.</p>
        <GoogleButton next={next} text="signin_with" />
        <AuthForm mode="signin" next={next} />
        <p className="auth__alt">
          <a href={`${WP_URL}/wp-login.php?action=lostpassword`}>Forgot your password?</a>
        </p>
        <p className="auth__alt">
          New here? <Link href={`/account/join/?next=${encodeURIComponent(next)}`}>Create a free account</Link>
        </p>
        <BotFieldsNote />
      </div>
    </div>
  )
}
