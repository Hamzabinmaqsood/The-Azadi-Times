import { SignJWT, jwtVerify } from 'jose'
import type { NextResponse } from 'next/server'

export interface SessionUser {
  id: number
  name: string
  email: string
  avatar?: string
}

const COOKIE = 'at_session'
/** Readable by the browser so the (static, cached) header can show "Hi, Name" without a server round-trip. */
const NAME_COOKIE = 'at_name'
const MAX_AGE = 60 * 60 * 24 * 30

const key = () => {
  const s = process.env.AUTH_SECRET
  if (!s || s.length < 32) throw new Error('AUTH_SECRET must be set (32+ characters)')
  return new TextEncoder().encode(s)
}

export async function createSession(res: NextResponse, user: SessionUser) {
  const token = await new SignJWT({ name: user.name, email: user.email, avatar: user.avatar })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key())
  const secure = process.env.NODE_ENV === 'production'
  res.cookies.set(COOKIE, token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: MAX_AGE })
  res.cookies.set(NAME_COOKIE, encodeURIComponent(user.name.split(' ')[0] || 'Reader'), { httpOnly: false, secure, sameSite: 'lax', path: '/', maxAge: MAX_AGE })
}

export function clearSession(res: NextResponse) {
  res.cookies.set(COOKIE, '', { path: '/', maxAge: 0 })
  res.cookies.set(NAME_COOKIE, '', { path: '/', maxAge: 0 })
}

export async function readSession(token?: string): Promise<SessionUser | null> {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, key())
    return { id: Number(payload.sub), name: String(payload.name || ''), email: String(payload.email || ''), avatar: payload.avatar as string | undefined }
  } catch {
    return null
  }
}

export const SESSION_COOKIE = COOKIE
