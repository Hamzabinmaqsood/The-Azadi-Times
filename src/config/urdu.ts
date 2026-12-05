/** Urdu edition (azaditimes.com/urdu) — names, copy and home-page layout. Sections come from the Urdu WordPress categories. */
import type { HomeSection } from './sections'

export const ur = {
  name: 'دی آزادی ٹائمز',
  nameEn: 'The Azadi Times Urdu',
  tagline: 'کشمیر کی آواز، ہر پل کے ساتھ',
  description: 'دی آزادی ٹائمز اردو — آزاد کشمیر، جموں و کشمیر، گلگت بلتستان اور دنیا بھر کی تازہ ترین خبریں، تجزیے، کالم، تاریخ اور اسلام سے متعلق مضامین۔',
  locale: 'ur_PK',
  /** Categories that never get their own home/nav section */
  hidden: ['uncategorized', 'Uncategorized'],
}

/** Variant for each home section, in order of the categories with the most stories. */
export const urVariants: HomeSection['variant'][] = ['feature', 'spotlight', 'grid', 'ranked', 'tinted', 'grid', 'scroller', 'grid', 'ranked', 'grid', 'scroller', 'grid']
