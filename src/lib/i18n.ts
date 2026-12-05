/**
 * Two editions share one set of components: English (/) and Urdu (/urdu, right-to-left).
 * The edition is stored per request (React cache) — every Urdu layout/page calls setLang('ur') first,
 * and shared components read it through t(), href() and the date helpers.
 */
import { cache } from 'react'

export type Lang = 'en' | 'ur'

const store = cache(() => ({ lang: 'en' as Lang }))
export const setLang = (lang: Lang) => {
  store().lang = lang
}
export const getLang = (): Lang => store().lang
export const isUrdu = () => getLang() === 'ur'

/** Edition-relative link: href('/latest/') → '/urdu/latest/' in the Urdu edition. */
export const href = (path: string) => (isUrdu() ? `/urdu${path}` : path)

const ur = {
  'Top stories': 'اہم خبریں',
  Latest: 'تازہ ترین',
  'All latest news →': 'تمام تازہ خبریں ←',
  'Must Read': 'ضرور پڑھیں',
  More: 'مزید',
  'More →': 'مزید ←',
  'swipe for more': 'مزید کے لیے سوائپ کریں',
  'Popular topics': 'مقبول موضوعات',
  'Trending topics': 'مقبول موضوعات',
  'No stories here yet.': 'یہاں ابھی کوئی خبر نہیں۔',
  page: 'صفحہ',
  '← Newer': '→ نئی',
  'Older →': 'پرانی ←',
  Pagination: 'صفحات',
  Breadcrumb: 'راستہ',
  'min read': 'منٹ کی پڑھائی',
  'Just now': 'ابھی ابھی',
  'min ago': 'منٹ پہلے',
  'h ago': 'گھنٹے پہلے',
  'The Daily Briefing': 'روزانہ خبرنامہ',
  'newsletter.text': 'کشمیر اور دنیا کی اہم ترین خبریں، ہر صبح آپ کے ان باکس میں۔ بالکل مفت۔',
  'newsletter.p1': 'کشمیر، گلگت بلتستان اور عالمی سرخیاں',
  'newsletter.p2': 'اہم بریکنگ نیوز الرٹس',
  'newsletter.p3': 'کوئی اسپام نہیں — ایک کلک میں ان سبسکرائب',
  'By signing up you agree to our': 'سائن اپ کر کے آپ ہماری اس پالیسی سے متفق ہیں:',
  'privacy policy': 'رازداری کی پالیسی',
  Advertisement: 'اشتہار',
  'Read more': 'یہ بھی پڑھیں',
} as const

export type Key = keyof typeof ur | string

/** Translate a UI string (English is the key). */
export function t(key: Key): string {
  if (getLang() !== 'ur') {
    if (key.startsWith('newsletter.')) return en[key] ?? key
    return key
  }
  return (ur as Record<string, string>)[key] ?? en[key] ?? key
}

const en: Record<string, string> = {
  'newsletter.text': 'The most important stories from Kashmir and beyond, in your inbox every morning. Free, in five minutes.',
  'newsletter.p1': 'Top Kashmir, GB & world headlines',
  'newsletter.p2': 'Breaking-news alerts when it matters',
  'newsletter.p3': 'No spam — unsubscribe with one click',
}
