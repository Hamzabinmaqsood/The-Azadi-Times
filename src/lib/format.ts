import { TIMEZONE } from '@/config/site'

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIMEZONE })
const longFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TIMEZONE })
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TIMEZONE })
const fullFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TIMEZONE })

export const formatDate = (iso: string) => dateFmt.format(new Date(iso))
const dayMonthFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: TIMEZONE })
/** Compact time for "Latest" lists: "3h" / "45m" today, otherwise "25 Nov". */
export function railTime(iso: string, now = Date.now()): string {
  const min = (now - new Date(iso).getTime()) / 60000
  if (min < 60) return `${Math.max(1, Math.round(min))}m`
  if (min < 60 * 24) return `${Math.round(min / 60)}h`
  return dayMonthFmt.format(new Date(iso))
}
export const formatLongDate = (iso: string | Date) => longFmt.format(new Date(iso))
export const formatTime = (iso: string) => timeFmt.format(new Date(iso))
export const formatFull = (iso: string) => `${fullFmt.format(new Date(iso))} PKT`

/** "12 min ago" / "3h ago" within a day, otherwise "24 Nov 2026". */
export function smartDate(iso: string, now = Date.now()): string {
  const diff = (now - new Date(iso).getTime()) / 60000
  if (diff < 1) return 'Just now'
  if (diff < 60) return `${Math.round(diff)} min ago`
  if (diff < 60 * 24) return `${Math.round(diff / 60)}h ago`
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
