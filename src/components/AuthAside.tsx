/** Benefits panel beside the sign-up form, and the small Turnstile notice. */
import { CheckIcon } from './Icons'

export const FREE_PERKS = [
  ['Listen to any article', 'In English or Urdu, on your phone — hands-free.'],
  ['Save stories for later', 'A reading list that follows you on every device.'],
  ['3 Premium stories a month', 'Exclusives, investigations and in-depth analysis.'],
  ['The Daily Briefing', 'Kashmir’s most important stories every morning.'],
  ['Join the conversation', 'Comment under your own name.'],
] as const

export const PREMIUM_PERKS = [
  ['No ads, anywhere', 'Faster, cleaner pages in English and Urdu.'],
  ['Unlimited Premium stories', 'Every exclusive and investigation, the moment it is published.'],
  ['The Kashmir Brief', 'A members-only weekly newsletter from our editors.'],
  ['Member badge', 'A ★ beside your name, and priority for your comments and tips.'],
  ['Fund independent journalism', 'Reporting from AJK, J&K and Gilgit-Baltistan without fear or favour.'],
] as const

export function JoinBenefits() {
  return (
    <aside className="auth__aside" aria-label="What you get">
      <p className="kicker">Free account</p>
      <ul className="perks">
        {FREE_PERKS.map(([t, d]) => (
          <li key={t}><CheckIcon /><span><strong>{t}</strong>{d}</span></li>
        ))}
      </ul>
      <div className="auth__aside-up">
        <p className="kicker">★ Azadi Premium</p>
        <p>Everything free, plus <strong>no ads</strong>, unlimited Premium stories and the weekly Kashmir Brief.</p>
        <a href="/membership/" className="kicker">Compare plans →</a>
      </div>
    </aside>
  )
}

export function BotFieldsNote() {
  if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return null
  return <p className="meta" style={{ marginTop: 14, fontSize: '0.75rem' }}>Protected by Cloudflare Turnstile against bots.</p>
}
