import type { NextRequest } from 'next/server'

/** Tiny in-memory rate limiter (one Node process on Hostinger). */
const hits = new Map<string, number[]>()

export function clientIp(req: NextRequest): string {
  // Cloudflare sits in front of the site: its header carries the real visitor address
  return req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || '0.0.0.0'
}

export function rateLimited(req: NextRequest, bucket: string, max: number, windowMs: number): boolean {
  const k = `${bucket}:${clientIp(req)}`
  const now = Date.now()
  const list = (hits.get(k) || []).filter((t) => now - t < windowMs)
  list.push(now)
  hits.set(k, list)
  if (hits.size > 5000) for (const [key, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(key)
  return list.length > max
}

/** Same-origin check for form posts (blocks cross-site form abuse). */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === req.headers.get('host')
  } catch {
    return false
  }
}

export const isEmail = (s: unknown): s is string => typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)

/* ------------------------------------------------------------- bot protection */

/** Throw-away inbox providers used by bots and spam sign-ups. */
const DISPOSABLE = new Set(
  'mailinator.com guerrillamail.com guerrillamail.info sharklasers.com grr.la 10minutemail.com 10minutemail.net tempmail.com temp-mail.org tempmail.net tempmailo.com yopmail.com yopmail.net trashmail.com trashmail.de getnada.com nada.email dispostable.com maildrop.cc fakeinbox.com throwawaymail.com mohmal.com emailondeck.com mintemail.com spamgourmet.com mailnesia.com tempinbox.com 1secmail.com 1secmail.org burnermail.io mailcatch.com moakt.com tempr.email discard.email spambox.us mytemp.email emailfake.com tmail.ws tmpmail.org luxusmail.org minuteinbox.com inboxkitten.com mail.tm mail.gw'.split(' '),
)
export const isDisposable = (email: string) => DISPOSABLE.has(email.split('@')[1]?.toLowerCase() || '')

/** Forms carry the time they were shown; anything submitted faster than a human can type is a bot. */
export function tooFast(ts: unknown, minMs = 2500): boolean {
  const t = Number(ts)
  if (!t) return false // older cached pages without the field
  const d = Date.now() - t
  return d >= 0 && d < minMs
}

/**
 * Cloudflare Turnstile (free, privacy-friendly "I'm not a robot", usually invisible).
 * Active when TURNSTILE_SECRET_KEY + NEXT_PUBLIC_TURNSTILE_SITE_KEY are set; otherwise always passes.
 */
export async function turnstileOk(token: unknown, req: NextRequest): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return true
  if (typeof token !== 'string' || !token) return false
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: clientIp(req) })
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, cache: 'no-store' })
    const j = (await r.json()) as { success?: boolean }
    return !!j.success
  } catch {
    return true // never lock real readers out because Cloudflare is unreachable
  }
}

/** All bot checks for a public form. Returns an error message, or null when the request looks human. */
export async function botCheck(req: NextRequest, b: Record<string, unknown>, minMs = 2500): Promise<string | null> {
  if (b.website) return 'Error'
  if (tooFast(b.ts, minMs)) return 'That was quick! Please try again.'
  if (!(await turnstileOk(b['cf-turnstile-response'] ?? b.turnstile, req))) return 'Please confirm you are not a robot and try again.'
  return null
}
