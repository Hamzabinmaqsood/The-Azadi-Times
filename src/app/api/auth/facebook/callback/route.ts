/** "Continue with Facebook" — step 2: Facebook sends the reader back here; we verify and sign them in. */
import { NextResponse, type NextRequest } from 'next/server'
import { createHmac } from 'node:crypto'
import { SITE_URL } from '@/config/site'
import { createSession, fromWp, type WpUser } from '@/lib/auth'
import { rateLimited } from '@/lib/guard'
import { safeNext } from '@/lib/nav'
import { wpSecure } from '@/lib/wp'

export const dynamic = 'force-dynamic'

const fail = (code: string) => {
  const res = NextResponse.redirect(new URL(`/account/join/?error=${code}`, SITE_URL))
  res.cookies.set('at_fb', '', { path: '/api/auth/facebook/', maxAge: 0 })
  return res
}

export async function GET(req: NextRequest) {
  const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
  const secret = process.env.FACEBOOK_APP_SECRET
  if (!appId || !secret) return fail('facebook')
  if (rateLimited(req, 'fb', 20, 15 * 60_000)) return fail('busy')
  const q = req.nextUrl.searchParams
  let saved: { state?: string; next?: string } = {}
  try {
    saved = JSON.parse(req.cookies.get('at_fb')?.value || '{}')
  } catch {}
  if (q.get('error')) return fail('cancelled')
  if (!q.get('code') || !saved.state || q.get('state') !== saved.state) return fail('facebook')

  try {
    const tokenUrl = new URL('https://graph.facebook.com/oauth/access_token')
    tokenUrl.searchParams.set('client_id', appId)
    tokenUrl.searchParams.set('client_secret', secret)
    tokenUrl.searchParams.set('redirect_uri', `${SITE_URL}/api/auth/facebook/callback/`)
    tokenUrl.searchParams.set('code', q.get('code')!)
    const tok = (await fetch(tokenUrl, { cache: 'no-store' }).then((r) => r.json())) as { access_token?: string }
    if (!tok.access_token) return fail('facebook')
    const proof = createHmac('sha256', secret).update(tok.access_token).digest('hex')
    const meUrl = new URL('https://graph.facebook.com/me')
    meUrl.searchParams.set('fields', 'id,name,email,picture.width(200).height(200)')
    meUrl.searchParams.set('access_token', tok.access_token)
    meUrl.searchParams.set('appsecret_proof', proof)
    const me = (await fetch(meUrl, { cache: 'no-store' }).then((r) => r.json())) as { id?: string; name?: string; email?: string; picture?: { data?: { url?: string; is_silhouette?: boolean } } }
    if (!me.id) return fail('facebook')
    // Facebook accounts made with a phone number have no email: ask them to use email or Google instead
    if (!me.email) return fail('fb_email')
    const r = await wpSecure<{ user?: WpUser; new?: boolean; message?: string }>('/azadi/v1/social-login', {
      provider: 'facebook',
      sub: me.id,
      email: me.email,
      name: me.name,
      picture: me.picture?.data?.is_silhouette ? '' : me.picture?.data?.url,
      newsletter: true,
    })
    if (!r.ok || !r.data.user) return fail('facebook')
    const next = safeNext(saved.next || '/account/', !!r.data.new)
    const res = NextResponse.redirect(new URL(next, SITE_URL))
    res.cookies.set('at_fb', '', { path: '/api/auth/facebook/', maxAge: 0 })
    await createSession(res, fromWp(r.data.user))
    return res
  } catch {
    return fail('facebook')
  }
}
