import type { Metadata } from 'next'
import { site } from '@/config/site'
import { getMembership } from '@/lib/wp'
import { MembershipPlans } from '@/components/client/Membership'
import { PREMIUM_PERKS } from '@/components/AuthAside'

export const revalidate = 600

export const metadata: Metadata = {
  title: 'Azadi Premium — support independent Kashmir journalism',
  description: `Read ${site.name} without ads, unlock every Premium story and get the members-only Kashmir Brief. Free accounts available.`,
  alternates: { canonical: '/membership/' },
}

const FAQ: [string, string][] = [
  ['What is a Premium story?', 'Exclusives, investigations and in-depth analysis marked ★ Premium. Free accounts can read a few every month; members read them all.'],
  ['How do I pay from Pakistan or AJK?', 'By card where available, or with JazzCash, Easypaisa or a bank transfer — then send us the screenshot on WhatsApp and we activate your membership, usually within the hour.'],
  ['I live abroad — can I join?', 'Yes. Choose “Outside Pakistan” for international pricing and pay by card or bank transfer.'],
  ['Can I cancel?', 'Anytime. Your membership simply runs until the end of the period you paid for — there are no automatic charges for manual payments.'],
  ['Does Premium remove ads on the Urdu site too?', 'Yes — your account works on azaditimes.com and azaditimes.com/urdu.'],
  ['Will the news stay free?', 'Yes. Our news coverage stays free for everyone. Membership funds the reporting that takes weeks, not hours.'],
]

export default async function MembershipPage() {
  const m = await getMembership()
  return (
    <div className="container membership">
      <header className="membership__hero">
        <p className="kicker">★ Azadi Premium</p>
        <h1>Independent journalism from Kashmir, without the ads</h1>
        <p className="membership__dek">The Azadi Times is reader-supported. Members fund reporting from AJK, Jammu & Kashmir and Gilgit-Baltistan — and get a faster, ad-free site, every Premium story and a weekly briefing from our editors.</p>
      </header>

      <MembershipPlans m={m} />

      <section className="membership__perks">
        <h2 className="hl hl-lg">What members get</h2>
        <ul className="perks perks--grid">
          {PREMIUM_PERKS.map(([t, d]) => (
            <li key={t}><span className="perks__star" aria-hidden="true">★</span><span><strong>{t}</strong>{d}</span></li>
          ))}
        </ul>
      </section>

      <section className="membership__faq">
        <h2 className="hl hl-lg">Questions</h2>
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }) }}
      />
    </div>
  )
}
