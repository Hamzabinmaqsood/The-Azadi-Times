/** "Continue with Facebook" — step 1: send the reader to Facebook's login dialog. */
import { NextResponse, type NextRequest } from 'next/server'
import { randomBytes } from 'node:crypto'
import { SITE_URL } from '@/config/site'
import { safeNext } from '@/lib/nav'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
  if (!appId || !process.env.FACEBOOK_APP_SECRET) return NextResponse.redirect(new URL('/account/join/', SITE_URL))
  const state = randomBytes(18).toString('base64url')
  const next = safeNext(req.nextUrl.searchParams.get('next') || '/account/')
  const url = new URL('https://www.facebook.com/dialog/oauth')
  url.searchParams.set('client_id', appId)
  url.searchParams.set('redirect_uri', `${SITE_URL}/api/auth/facebook/callback/`)
  url.searchParams.set('state', state)
  url.searchParams.set('scope', 'public_profile,email')
  url.searchParams.set('response_type', 'code')
  const res = NextResponse.redirect(url)
  const secure = process.env.NODE_ENV === 'production'
  res.cookies.set('at_fb', JSON.stringify({ state, next }), { httpOnly: true, secure, sameSite: 'lax', path: '/api/auth/facebook/', maxAge: 600 })
  return res
}
