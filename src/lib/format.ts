import { TIMEZONE } from '@/config/site'
import { getLang, t } from './i18n'

const mk = (locale: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: TIMEZONE, ...o })
const F = {
  en: {
    date: mk('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    long: mk('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    time: mk('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }),
    full: mk('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }),
    dayMonth: mk('en-GB', { day: 'numeric', month: 'short' }),
    short: mk('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
  },
  ur: {
    date: mk('ur-PK', { day: 'numeric', month: 'long', year: 'numeric' }),
    long: mk('ur-PK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    time: mk('ur-PK', { hour: '2-digit', minute: '2-digit', hour12: false }),
    full: mk('ur-PK', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }),
    dayMonth: mk('ur-PK', { day: 'numeric', month: 'short' }),
    short: mk('ur-PK', { day: 'numeric', month: 'long', year: 'numeric' }),
  },
}
const f = () => F[getLang()]

export const formatDate = (iso: string) => f().date.format(new Date(iso))
/** Compact time for "Latest" lists: "3h" / "45m" today, otherwise "25 Nov". */
export function railTime(iso: string, now = Date.now()): string {
  const min = (now - new Date(iso).getTime()) / 60000
  const ur = getLang() === 'ur'
  if (min < 60) return ur ? `${Math.max(1, Math.round(min))} منٹ` : `${Math.max(1, Math.round(min))}m`
  if (min < 60 * 24) return ur ? `${Math.round(min / 60)} گھنٹے` : `${Math.round(min / 60)}h`
  return f().dayMonth.format(new Date(iso))
}
export const formatShortDate = (iso: string | Date) => f().short.format(new Date(iso))
export const formatLongDate = (iso: string | Date) => f().long.format(new Date(iso))
export const formatTime = (iso: string) => f().time.format(new Date(iso))
export const formatFull = (iso: string) => (getLang() === 'ur' ? `${f().full.format(new Date(iso)).replace(' کو ', '، ')}` : `${f().full.format(new Date(iso))} PKT`)

/** "12 min ago" / "3h ago" within a day, otherwise "24 Nov 2026". */
export function smartDate(iso: string, now = Date.now()): string {
  const diff = (now - new Date(iso).getTime()) / 60000
  if (diff < 1) return t('Just now')
  if (diff < 60) return `${Math.round(diff)} ${t('min ago')}`
  if (diff < 60 * 24) return getLang() === 'ur' ? `${Math.round(diff / 60)} ${t('h ago')}` : `${Math.round(diff / 60)}h ago`
  return formatDate(iso)
}

export const isFresh = (iso: string, hours = 3, now = Date.now()) => now - new Date(iso).getTime() < hours * 3600_000

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
