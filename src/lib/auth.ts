import { SignJWT, jwtVerify } from 'jose'
import type { NextResponse } from 'next/server'
import { wpSecure } from './wp'

export type Plan = 'free' | 'premium'
export interface SessionUser {
  id: number
  name: string
  email: string
  avatar?: string
  plan?: Plan
  /** unix seconds; 0 for free accounts */
  planExpires?: number
}
/** What WordPress (azadi-headless plugin) returns for a user */
export interface WpUser { id: number; name: string; email: string; avatar?: string; plan?: Plan; plan_expires?: number }
export const fromWp = (u: WpUser): SessionUser => ({ id: u.id, name: u.name, email: u.email, avatar: u.avatar || undefined, plan: u.plan === 'premium' ? 'premium' : 'free', planExpires: u.plan_expires || 0 })

const COOKIE = 'at_session'
/** Readable by the browser so the (static, cached) pages can show "Hi, Name" without a server round-trip. */
const NAME_COOKIE = 'at_name'
/** Readable flag for Premium members: hides ads before paint. (Setting it by hand only hides ads — content is checked on the server.) */
const PLAN_COOKIE = 'at_plan'
const MAX_AGE = 60 * 60 * 24 * 30
/** Plan is re-checked with WordPress at most this often (membership bought / expired). */
export const PLAN_RECHECK = 60 * 60 * 6

const key = () => {
  const s = process.env.AUTH_SECRET
  if (!s || s.length < 32) throw new Error('AUTH_SECRET must be set (32+ characters)')
  return new TextEncoder().encode(s)
}

export async function createSession(res: NextResponse, user: SessionUser) {
  const now = Math.floor(Date.now() / 1000)
  const premium = user.plan === 'premium' && (user.planExpires ?? 0) > now
  const token = await new SignJWT({ name: user.name, email: user.email, avatar: user.avatar, plan: premium ? 'premium' : 'free', pexp: premium ? user.planExpires : 0, chk: now })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key())
  const secure = process.env.NODE_ENV === 'production'
  const base = { secure, sameSite: 'lax' as const, path: '/' }
  res.cookies.set(COOKIE, token, { ...base, httpOnly: true, maxAge: MAX_AGE })
  res.cookies.set(NAME_COOKIE, encodeURIComponent(user.name.split(' ')[0] || 'Reader'), { ...base, httpOnly: false, maxAge: MAX_AGE })
  if (premium) res.cookies.set(PLAN_COOKIE, 'premium', { ...base, httpOnly: false, maxAge: Math.min(MAX_AGE, (user.planExpires ?? 0) - now) })
  else res.cookies.set(PLAN_COOKIE, '', { path: '/', maxAge: 0 })
}

export function clearSession(res: NextResponse) {
  for (const c of [COOKIE, NAME_COOKIE, PLAN_COOKIE]) res.cookies.set(c, '', { path: '/', maxAge: 0 })
}

export interface Session extends SessionUser { checkedAt: number }

export async function readSession(token?: string): Promise<Session | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, key())
    const now = Math.floor(Date.now() / 1000)
    const pexp = Number(payload.pexp || 0)
    return {
      id: Number(payload.sub),
      name: String(payload.name || ''),
      email: String(payload.email || ''),
      avatar: payload.avatar as string | undefined,
      plan: payload.plan === 'premium' && pexp > now ? 'premium' : 'free',
      planExpires: pexp,
      checkedAt: Number(payload.chk || 0),
    }
  } catch {
    return null
  }
}

export interface MeResponse { user?: WpUser; saved?: SavedStory[]; reads_left?: number; since?: number; payments?: { status: 'pending' | 'approved' | 'rejected'; plan: string; amount: string; at: number }[] }
export interface SavedStory { path: string; title: string; image?: string; at: number }

/** Fresh account data from WordPress (plan, saved stories, Premium reads left). */
export async function fetchMe(userId: number) {
  const r = await wpSecure<MeResponse>('/azadi/v1/me', { user_id: userId })
  return r.ok && r.data.user ? r.data : null
}

export const SESSION_COOKIE = COOKIE
