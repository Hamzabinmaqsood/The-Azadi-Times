import type { NextRequest } from 'next/server'

/** Tiny in-memory rate limiter (one Node process on Hostinger). */
const hits = new Map<string, number[]>()

export function clientIp(req: NextRequest): string {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || '0.0.0.0'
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
