/** A member sends proof of a JazzCash / Easypaisa / bank payment (screenshot + transaction ID) for approval in WordPress. */
import { NextResponse, type NextRequest } from 'next/server'
import { readSession, SESSION_COOKIE } from '@/lib/auth'
import { rateLimited, sameOrigin } from '@/lib/guard'
import { getMembership, wpSecure } from '@/lib/wp'

const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const METHODS = new Set(['jazzcash', 'easypaisa', 'bank', 'raast', 'remittance'])

export async function POST(req: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' }
  const err = (message: string, status = 400) => NextResponse.json({ message }, { status, headers })
  if (!sameOrigin(req)) return err('Bad origin', 403)
  const s = await readSession(req.cookies.get(SESSION_COOKIE)?.value)
  if (!s) return err('Please sign in first.', 401)
  if (rateLimited(req, 'payment', 6, 60 * 60_000)) return err('Too many submissions. Please try again later.', 429)

  const form = await req.formData().catch(() => null)
  if (!form) return err('Invalid form')
  if (form.get('website')) return err('Error')
  const plan = form.get('plan') === 'monthly' ? 'monthly' : 'yearly'
  const region = form.get('region') === 'intl' ? 'intl' : 'pk'
  const method = String(form.get('method') || '')
  const txn = String(form.get('txn') || '').trim()
  const file = form.get('screenshot')
  if (!METHODS.has(method)) return err('Please choose how you paid.')
  if (txn.length < 4) return err('Please enter the transaction ID from your receipt.')
  if (!(file instanceof File) || !file.size) return err('Please attach the payment screenshot.')
  if (!TYPES.has(file.type)) return err('The screenshot must be a JPG, PNG or WebP image.')
  if (file.size > 6 * 1024 * 1024) return err('The screenshot is too large (max 6 MB).')

  // the amount always comes from our own price list, never from the browser
  const m = await getMembership()
  const amount = region === 'pk' ? (plan === 'monthly' ? m.price_monthly : m.price_yearly) : plan === 'monthly' ? m.price_monthly_intl : m.price_yearly_intl
  const image = Buffer.from(await file.arrayBuffer()).toString('base64')
  const r = await wpSecure<{ message?: string; payments?: unknown[] }>('/azadi/v1/payment-submit', {
    user_id: s.id,
    plan,
    region,
    method,
    txn: txn.slice(0, 60),
    amount,
    note: String(form.get('note') || '').slice(0, 500),
    image,
  })
  if (!r.ok) return err(r.data.message || 'Could not send your payment. Please try again.', r.status || 500)
  return NextResponse.json({ ok: true, payments: r.data.payments ?? [] }, { headers })
}
