import type { Metadata } from 'next'
import Link from '@/components/Link'
import { WP_URL } from '@/config/site'
import { AuthForm } from '@/components/client/Forms'

export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: true } }

export default function SignInPage() {
  return (
    <div className="container">
      <div className="auth">
        <h1>Sign in</h1>
        <p className="auth__sub">Welcome back to The Azadi Times.</p>
        <AuthForm mode="signin" />
        <p className="auth__alt">
          <a href={`${WP_URL}/wp-login.php?action=lostpassword`}>Forgot your password?</a>
        </p>
        <p className="auth__alt">
          New here? <Link href="/account/join/">Create a free account</Link>
        </p>
      </div>
    </div>
  )
}
