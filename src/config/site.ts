/**
 * Central brand + site configuration. Edit here; everything else reads from it.
 */
const env = (k: string, d = '') => (process.env[k] ?? d).trim()

export const SITE_URL = env('SITE_URL', 'https://azaditimes.com').replace(/\/$/, '')
export const WP_URL = env('WP_URL', 'https://azaditimes.com').replace(/\/$/, '')
/** false on staging → every page gets noindex, robots.txt disallows all */
export const SITE_INDEXABLE = env('SITE_INDEXABLE', 'true') !== 'false'
export const TIMEZONE = 'Asia/Karachi'

export const site = {
  name: 'The Azadi Times',
  shortName: 'Azadi Times',
  tagline: 'Independent journalism on Kashmir, the region and the world',
  description:
    'Independent Kashmir-focused journalism covering politics, human rights, regional affairs and world news — from Azad Jammu & Kashmir, Gilgit-Baltistan, Ladakh and the diaspora.',
  locale: 'en_US',
  language: 'en',
  /** Square logo used for Google (Organization schema) and social previews. Served through the /wp-content proxy. */
  logoSquare: '/wp-content/uploads/2026/09/Logo-Azadi-times-01-1024x1024.jpg',
  favicon: '/wp-content/uploads/2026/08/cropped-Logo-Azadi-times-scaled-1-270x270.png',
  /** Optional: path/URL of a horizontal logo image. If empty, the SVG wordmark is used. */
  logoHorizontal: env('NEXT_PUBLIC_LOGO_URL'),
  twitterHandle: '@azaditimes',
  social: [
    { name: 'Facebook', url: 'https://www.facebook.com/azaditimesdotcom/' },
    { name: 'X', url: 'https://twitter.com/azaditimes' },
    { name: 'Instagram', url: 'https://www.instagram.com/azaditimesjk/' },
    { name: 'YouTube', url: 'https://www.youtube.com/@AzadiTimesNews' },
    { name: 'TikTok', url: 'https://www.tiktok.com/@azaditimes' },
  ],
  /** WordPress page slugs used for special pages */
  pages: {
    newsletter: 'the-azadi-times-newsletter',
    about: 'about-us',
    contact: 'contact-us',
    privacy: 'privacy',
    terms: 'terms-of-service',
    corrections: 'edit-your-submission',
    ethics: 'dnpa-code-of-ethics',
    advertise: 'advertise1',
    adPolicy: 'policy',
    jobs: 'azadi-jobs',
    submitStory: 'services/media-journalism/press-release',
    live: 'jkjaac-live-updates',
  },
} as const

export const absoluteUrl = (path = '/') => `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`
