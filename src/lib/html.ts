import { SITE_URL, WP_URL } from '@/config/site'

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©', reg: '®',
  trade: '™', middot: '·', bull: '•', deg: '°', times: '×', eacute: 'é', rsaquo: '›', lsaquo: '‹',
}

/** Decode HTML entities in WordPress titles/excerpts → plain text. */
export function decodeEntities(input = ''): string {
  return input.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : m
    }
    return NAMED[code.toLowerCase()] ?? m
  })
}

export function stripTags(html = ''): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
}

/** Plain-text excerpt without WordPress "[…]" / "Read more" tails. */
export function cleanExcerpt(html = '', max = 220): string {
  let t = stripTags(html).replace(/\[(…|&hellip;|\.\.\.)\]\s*$/u, '').replace(/(Read more|Continue reading).*$/i, '').trim()
  if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') + '…'
  return t
}

export function countWords(html = ''): number {
  const t = stripTags(html)
  return t ? t.split(' ').length : 0
}

export function readingMinutes(html = ''): number {
  return Math.max(1, Math.round(countWords(html) / 220))
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Every origin WordPress might print in its HTML/XML. */
export function wpOrigins(): string[] {
  const list = new Set<string>()
  for (const u of [WP_URL, process.env.WP_HOME_URL, 'https://azaditimes.com', 'https://www.azaditimes.com', 'http://azaditimes.com']) {
    if (!u) continue
    try {
      const o = new URL(u).origin
      if (o !== SITE_URL) list.add(o)
    } catch {}
  }
  return [...list]
}

/** Point every WordPress link at the new front end (keeps /wp-content paths — they are proxied). */
export function rewriteOrigins(text: string): string {
  let out = text
  const site = new URL(SITE_URL)
  for (const o of wpOrigins()) {
    const host = new URL(o).host
    // matches https://host, http://host, //host and JSON-escaped https:\/\/host
    // (uploads stay on the WordPress host: served directly by its CDN = faster images)
    const re = new RegExp(`(https?:)?(\\\\?/\\\\?/)${escapeRe(host)}(?![\\w.-])(?!\\\\?/wp-(content|includes)/)`, 'g')
    out = out.replace(re, (_m, proto: string | undefined, slashes: string) => `${proto ? site.protocol : ''}${slashes}${site.host}`)
    // e-mail addresses: the site copy turned info@azaditimes.com into info@cms.azaditimes.com in the database
    if (host !== site.host) out = out.replace(new RegExp(`([\\w.+-])@${escapeRe(host)}(?![\\w.-])`, 'gi'), `$1@${site.host.replace(/^www\./, '')}`)
  }
  return out
}

/** Make WordPress article HTML fast, safe and on-brand. Runs on the server only. */
export function transformContent(html = ''): string {
  let out = rewriteOrigins(html)
  // Lazy-load + async decode every inline image/iframe (the hero image is rendered separately with priority)
  out = out.replace(/<img\b(?![^>]*\bloading=)/gi, '<img loading="lazy" decoding="async"')
  out = out.replace(/<iframe\b(?![^>]*\bloading=)/gi, '<iframe loading="lazy"')
  // Responsive tables
  out = out.replace(/<table\b/gi, '<div class="table-scroll"><table').replace(/<\/table>/gi, '</table></div>')
  // External links open safely in a new tab
  const siteHost = new URL(SITE_URL).host
  out = out.replace(/<a\b([^>]*?)href="(https?:\/\/[^"]+)"([^>]*)>/gi, (m, pre: string, href: string, post: string) => {
    try {
      if (new URL(href).host === siteHost) return m
    } catch {
      return m
    }
    if (/\btarget=/.test(pre + post)) return m
    return `<a${pre}href="${href}"${post} target="_blank" rel="noopener">`
  })
  // Remove empty paragraphs left by editors
  out = out.replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '')
  // Never ship scripts except known embed loaders
  out = out.replace(/<script\b(?![^>]*(platform\.twitter\.com|instagram\.com\/embed|tiktok\.com\/embed|connect\.facebook\.net))[^>]*>[\s\S]*?<\/script>/gi, '')
  return out
}

const CONTAINERS = new Set(['div', 'figure', 'blockquote', 'ul', 'ol', 'table', 'section', 'aside', 'details', 'pre'])

/**
 * Split article HTML after the given top-level paragraph numbers (1-based),
 * so in-article modules ("Read more", ads, newsletter) can be placed between paragraphs.
 */
export function splitAfterParagraphs(html: string, after: number[]): string[] {
  const targets = new Set(after)
  const cuts: number[] = []
  let depth = 0
  let pCount = 0
  const re = /<(\/?)([a-z0-9]+)\b[^>]*>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    const closing = m[1] === '/'
    const tag = m[2].toLowerCase()
    if (CONTAINERS.has(tag)) depth += closing ? -1 : 1
    if (depth < 0) depth = 0
    if (closing && tag === 'p' && depth === 0) {
      pCount++
      if (targets.has(pCount)) cuts.push(re.lastIndex)
    }
  }
  const parts: string[] = []
  let last = 0
  for (const c of cuts) {
    parts.push(html.slice(last, c))
    last = c
  }
  parts.push(html.slice(last))
  return parts
}

export function countTopLevelParagraphs(html: string): number {
  return splitAfterParagraphs(html, Array.from({ length: 200 }, (_, i) => i + 1)).length - 1
}
