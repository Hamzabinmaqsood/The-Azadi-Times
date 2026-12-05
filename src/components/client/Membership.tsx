'use client'

/** Plan picker + checkout on /membership/. Prices and payment details come from WordPress (Settings → Azadi Membership). */
import { useEffect, useState } from 'react'
import type { MembershipSettings } from '@/lib/wp'
import { memberName, isPremium } from './Members'

type Region = 'pk' | 'intl'
type Cycle = 'monthly' | 'yearly'

const FEATURES: [string, boolean, boolean, boolean][] = [
  // label, reader, free account, premium
  ['All news, free', true, true, true],
  ['Listen to articles', false, true, true],
  ['Save stories on every device', false, true, true],
  ['The Daily Briefing newsletter', true, true, true],
  ['Comment under your name', false, true, true],
  ['Premium stories', false, true, true],
  ['No ads', false, false, true],
  ['The Kashmir Brief (members’ weekly)', false, false, true],
  ['★ Member badge', false, false, true],
]

export function MembershipPlans({ m }: { m: MembershipSettings }) {
  const [region, setRegion] = useState<Region>('pk')
  const [cycle, setCycle] = useState<Cycle>('yearly')
  const [who, setWho] = useState<{ name: string | null; premium: boolean }>({ name: null, premium: false })
  useEffect(() => {
    setWho({ name: memberName(), premium: isPremium() })
    // readers outside Pakistan see their price first
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    if (tz && tz !== 'Asia/Karachi') setRegion('intl')
  }, [])

  const price = region === 'pk' ? (cycle === 'monthly' ? m.price_monthly : m.price_yearly) : cycle === 'monthly' ? m.price_monthly_intl : m.price_yearly_intl
  const per = cycle === 'monthly' ? '/month' : '/year'
  const checkout = cycle === 'monthly' ? m.checkout_monthly_url : m.checkout_yearly_url
  const freeReads = m.free_premium_reads
  const num = (x: string) => Number(String(x).replace(/[^\d.]/g, '')) || 0
  const save = (() => {
    const mo = num(region === 'pk' ? m.price_monthly : m.price_monthly_intl)
    const yr = num(region === 'pk' ? m.price_yearly : m.price_yearly_intl)
    return mo && yr ? Math.round((1 - yr / (mo * 12)) * 100) : 0
  })()

  const premiumCta = () => {
    if (who.premium) return <a className="btn btn-ghost" href="/account/">You’re a member ★</a>
    if (!who.name) return <a className="btn btn-red" href="/account/join/?next=%2Fmembership%2F%23pay">Go Premium</a>
    return <a className="btn btn-red" href="#pay">Go Premium</a>
  }

  return (
    <>
      <div className="plans__toggles">
        <div className="seg" role="group" aria-label="Where you live">
          <button type="button" aria-pressed={region === 'pk'} onClick={() => setRegion('pk')}>Pakistan / AJK</button>
          <button type="button" aria-pressed={region === 'intl'} onClick={() => setRegion('intl')}>Outside Pakistan</button>
        </div>
        <div className="seg" role="group" aria-label="Billing">
          <button type="button" aria-pressed={cycle === 'monthly'} onClick={() => setCycle('monthly')}>Monthly</button>
          <button type="button" aria-pressed={cycle === 'yearly'} onClick={() => setCycle('yearly')}>Yearly {save > 0 && <span className="seg__save">save {save}%</span>}</button>
        </div>
      </div>

      <div className="plans">
        <div className="plan">
          <p className="plan__name">Reader</p>
          <p className="plan__price">Free</p>
          <p className="plan__note">No account needed</p>
          <ul className="plan__list">{FEATURES.map(([f, a]) => <Feat key={f} on={a} label={f} />)}</ul>
          <a className="btn btn-ghost" href="/">Keep reading</a>
        </div>
        <div className="plan">
          <p className="plan__name">Free account</p>
          <p className="plan__price">Rs 0</p>
          <p className="plan__note">{freeReads > 0 ? `${freeReads} Premium stories a month` : 'Members’ features, free'}</p>
          <ul className="plan__list">{FEATURES.map(([f, , b]) => <Feat key={f} on={b} label={f === 'Premium stories' ? `${freeReads} Premium stories / month` : f} />)}</ul>
          {who.name ? <a className="btn btn-ghost" href="/account/">Your account</a> : <a className="btn btn-dark" href="/account/join/?next=%2Fmembership%2F">Create free account</a>}
        </div>
        <div className="plan plan--premium">
          <span className="plan__flag">Best value</span>
          <p className="plan__name">★ Azadi Premium</p>
          <p className="plan__price">{price}<small>{per}</small></p>
          <p className="plan__note">Cancel anytime</p>
          <ul className="plan__list">{FEATURES.map(([f, , , c]) => <Feat key={f} on={c} label={f === 'Premium stories' ? 'Unlimited Premium stories' : f} />)}</ul>
          {premiumCta()}
        </div>
      </div>

      {m.enabled && (
        <section id="pay" className="pay">
          <h2 className="hl hl-lg">Become a member</h2>
          {who.premium ? (
            <p className="pay__ok">You are an Azadi Premium member — thank you for supporting independent journalism. ★</p>
          ) : !who.name ? (
            <>
              <p>First create your free account (or sign in) — your membership is added to it.</p>
              <div className="pay__actions">
                <a className="btn btn-red" href="/account/join/?next=%2Fmembership%2F%23pay">Create free account</a>
                <a className="btn btn-ghost" href="/account/signin/?next=%2Fmembership%2F%23pay">Sign in</a>
              </div>
            </>
          ) : (
            <>
              <p>
                <strong>{price}{per}</strong> — {region === 'pk' ? 'pay by card, JazzCash, Easypaisa or bank transfer.' : 'pay by card from anywhere.'}
              </p>
              <div className="pay__methods">
                {checkout && (
                  <div className="pay__method">
                    <h3>Card</h3>
                    <p>Visa / Mastercard, secure checkout. Membership starts as soon as the payment is confirmed.</p>
                    <a className="btn btn-red" href={checkout} target="_blank" rel="noopener">Pay {price} by card</a>
                  </div>
                )}
                {(m.payment_instructions || m.whatsapp) && (
                  <div className="pay__method">
                    <h3>{region === 'pk' ? 'JazzCash · Easypaisa · Bank' : 'Bank transfer'}</h3>
                    {m.payment_instructions && <pre className="pay__details">{m.payment_instructions}</pre>}
                    {m.whatsapp && (
                      <a
                        className="btn btn-whatsapp"
                        target="_blank"
                        rel="noopener"
                        href={`https://wa.me/${m.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Assalam o Alaikum! I have paid ${price}${per} for Azadi Premium (${cycle}). My account name: ${who.name}. Screenshot attached.`)}`}
                      >
                        Send payment screenshot on WhatsApp
                      </a>
                    )}
                    <p className="meta">We activate your membership within a few hours (usually much sooner).</p>
                  </div>
                )}
                {!checkout && !m.payment_instructions && !m.whatsapp && <p>Online payments are being set up — please check back soon.</p>}
              </div>
            </>
          )}
        </section>
      )}
    </>
  )
}

function Feat({ on, label }: { on: boolean; label: string }) {
  return (
    <li className={on ? '' : 'is-off'}>
      {on ? (
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      )}
      <span>{label}</span>
      <span className="sr-only">{on ? ' — included' : ' — not included'}</span>
    </li>
  )
}
