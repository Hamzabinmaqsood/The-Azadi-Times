import localFont from 'next/font/local'

// Self-hosted variable fonts (no third-party request, no layout shift)
// Headlines: Playfair Display — high-contrast editorial serif
export const playfair = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2', style: 'normal', weight: '400 900' }],
  variable: '--f-display',
  display: 'swap',
  fallback: ['Georgia', 'Times New Roman', 'serif'],
  adjustFontFallback: 'Times New Roman',
})
// Opinion headlines & pull quotes only: loaded on demand, never preloaded
export const playfairItalic = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-italic.woff2', style: 'italic', weight: '400 900' }],
  variable: '--f-display-italic',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
})
// Reading text (article body, standfirsts): Source Serif 4 — built for long-form screen reading
export const sourceSerif = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2', style: 'normal', weight: '200 900' }],
  variable: '--f-text',
  display: 'swap',
  preload: false,
  fallback: ['Georgia', 'serif'],
  adjustFontFallback: 'Times New Roman',
})
// Interface: DM Sans — clean, friendly, very legible on phones
export const dmSans = localFont({
  src: [{ path: '../../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2', style: 'normal', weight: '100 1000' }],
  variable: '--f-sans',
  display: 'swap',
  fallback: ['system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
  adjustFontFallback: 'Arial',
})

