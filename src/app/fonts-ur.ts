import localFont from 'next/font/local'

// ---- Urdu edition
// Headlines: Noto Nastaliq Urdu — the calligraphic style Urdu readers expect from a newspaper
export const nastaliq = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-wght-normal.woff2', style: 'normal', weight: '400 700' }],
  variable: '--f-ur-display',
  display: 'swap',
  // not preloaded: Next would otherwise add the preload to English pages too (one font manifest for both root layouts)
  preload: false,
  fallback: ['Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', 'Noto Naskh Arabic', 'serif'],
  adjustFontFallback: false,
})
// Body text: Noto Naskh Arabic — compact and very readable on phones
export const naskh = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/noto-naskh-arabic/files/noto-naskh-arabic-arabic-wght-normal.woff2', style: 'normal', weight: '400 700' }],
  variable: '--f-ur-text',
  display: 'swap',
  preload: false,
  fallback: ['Noto Naskh Arabic', 'Geeza Pro', 'Tahoma', 'serif'],
  adjustFontFallback: false,
})
// Latin bits inside Urdu pages (numbers in English, "English" link, form fields)
export const dmSansUr = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2', style: 'normal', weight: '100 1000' }],
  variable: '--f-sans',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
  adjustFontFallback: 'Arial',
})
