/**
 * Section ("pillar") colours + navigation + homepage layout.
 * Categories are referenced by their WordPress slug; their URL is read from WordPress,
 * so changing a category's parent in WP never breaks a link here.
 */

export type Pillar = 'news' | 'world' | 'opinion' | 'features' | 'environment' | 'business' | 'sport'

/** Top-level category slug → pillar. Anything unknown falls back to "news". */
export const pillarBySlug: Record<string, Pillar> = {
  news: 'news', kashmir: 'news', 'gilgit-baltistan': 'news', ladakh: 'news', dadyal: 'news',
  'human-rights': 'news', politics: 'news', 'jkjaac-public-rights-movement': 'news',
  world: 'world', 'islamic-world': 'world',
  opinion: 'opinion', analysis: 'opinion', editorial: 'opinion', articles: 'opinion',
  culture: 'features', history: 'features', 'travel-tourism': 'features', profiles: 'features',
  featured: 'features', multimedia: 'features', entertainment: 'features', food: 'features',
  poetry: 'features', 'lifestyle-culture': 'features', health: 'features',
  environment: 'environment', wildlife: 'environment',
  business: 'business', technology: 'business', education: 'business', 'gaming-rewards': 'business',
  sports: 'sport', cricket: 'sport', football: 'sport',
}

/** Short labels where the WordPress category name is long */
export const shortLabels: Record<string, string> = {
  'jkjaac-public-rights-movement': 'JKJAAC',
  culture: 'Culture',
  'travel-tourism': 'Travel',
  'lifestyle-culture': 'Lifestyle',
  food: 'Food',
  'gaming-rewards': 'Gaming',
  sports: 'Sport',
}

/** Horizontally-scrolling section bar, in reading-priority order. */
export const navSections: { slug: string; label: string }[] = [
  { slug: 'kashmir', label: 'Kashmir' },
  { slug: 'jkjaac-public-rights-movement', label: 'JKJAAC' },
  { slug: 'politics', label: 'Politics' },
  { slug: 'human-rights', label: 'Human Rights' },
  { slug: 'gilgit-baltistan', label: 'Gilgit-Baltistan' },
  { slug: 'ladakh', label: 'Ladakh' },
  { slug: 'world', label: 'World' },
  { slug: 'opinion', label: 'Opinion' },
  { slug: 'editorial', label: 'Editorials' },
  { slug: 'analysis', label: 'Analysis' },
  { slug: 'articles', label: 'Articles' },
  { slug: 'history', label: 'History' },
  { slug: 'environment', label: 'Environment' },
  { slug: 'business', label: 'Business' },
  { slug: 'technology', label: 'Technology' },
  { slug: 'education', label: 'Education' },
  { slug: 'culture', label: 'Culture' },
  { slug: 'travel-tourism', label: 'Travel' },
  { slug: 'health', label: 'Health' },
  { slug: 'sports', label: 'Sport' },
  { slug: 'islamic-world', label: 'Islamic World' },
  { slug: 'multimedia', label: 'Multimedia' },
  { slug: 'dadyal', label: 'Dadyal' },
]

export type HomeVariant =
  | 'feature' // 1 big + list
  | 'spotlight' // dark band, 1 big + 3
  | 'opinion' // author cards
  | 'grid' // 4-up image grid
  | 'scroller' // horizontal swipe rail
  | 'ranked' // numbered long-reads
  | 'tinted' // coloured band, 1 + 3
  | 'media' // dark video/photo tiles

export interface HomeSection {
  id: string
  title: string
  /** Category slugs whose posts (including child categories) feed this section */
  slugs: string[]
  variant: HomeVariant
  limit: number
  /** Optional sub-links shown in the section header */
  subs?: { slug: string; label: string }[]
  dek?: string
}

/** Homepage blocks between the lead package and the footer, top to bottom. */
export const homeSections: (HomeSection | { id: string; special: 'newsletter' | 'ad' | 'regional' | 'trio' | 'duo' | 'topics' | 'about' | 'join' })[] = [
  {
    id: 'kashmir', title: 'Kashmir', slugs: ['kashmir'], variant: 'feature', limit: 7,
    subs: [{ slug: 'politics', label: 'Politics' }, { slug: 'human-rights', label: 'Human Rights' }, { slug: 'jkjaac-public-rights-movement', label: 'JKJAAC' }],
  },
  { id: 'ad-1', special: 'ad' },
  {
    id: 'jkjaac', title: 'Public Rights Movement', slugs: ['jkjaac-public-rights-movement'], variant: 'spotlight', limit: 4,
    dek: 'Tracking the Jammu Kashmir Joint Awami Action Committee — demands, talks, court cases and protests.',
  },
  {
    id: 'opinion', title: 'Opinion & Analysis', slugs: ['opinion', 'editorial', 'analysis'], variant: 'opinion', limit: 4,
    subs: [{ slug: 'editorial', label: 'Editorials' }, { slug: 'analysis', label: 'Analysis' }],
  },
  { id: 'world', title: 'World', slugs: ['world'], variant: 'grid', limit: 4 },
  { id: 'regional', special: 'regional' },
  { id: 'newsletter', special: 'newsletter' },
  { id: 'articles', title: 'From Our Writers', slugs: ['articles'], variant: 'scroller', limit: 8, dek: 'Reporting, reflections and essays from contributors across Kashmir and the diaspora.' },
  { id: 'history', title: 'History & Heritage', slugs: ['history'], variant: 'ranked', limit: 5, dek: 'The long view: the people, places and decisions that shaped Jammu & Kashmir.' },
  { id: 'environment', title: 'Environment', slugs: ['environment'], variant: 'tinted', limit: 4, subs: [{ slug: 'wildlife', label: 'Wildlife' }] },
  { id: 'ad-2', special: 'ad' },
  { id: 'duo', special: 'duo' },
  { id: 'travel', title: 'Travel & Tourism', slugs: ['travel-tourism'], variant: 'scroller', limit: 8, dek: 'Neelum, Leepa, Rawalakot and beyond — where to go and what to know.' },
  { id: 'culture', title: 'Culture & Life', slugs: ['culture'], variant: 'grid', limit: 4, subs: [{ slug: 'poetry', label: 'Poetry' }, { slug: 'food', label: 'Food' }, { slug: 'entertainment', label: 'Entertainment' }] },
  { id: 'trio', special: 'trio' },
  { id: 'ad-3', special: 'ad' },
  { id: 'join', special: 'join' },
  { id: 'multimedia', title: 'Multimedia', slugs: ['multimedia'], variant: 'media', limit: 4 },
  { id: 'islamic', title: 'Islamic World', slugs: ['islamic-world'], variant: 'grid', limit: 4 },
  { id: 'topics', special: 'topics' },
  { id: 'about', special: 'about' },
]

/** Region columns ("Across the region") */
export const regionalColumns = [
  { slug: 'gilgit-baltistan', title: 'Gilgit-Baltistan' },
  { slug: 'ladakh', title: 'Ladakh' },
  { slug: 'dadyal', title: 'Dadyal' },
]
/** Two-column block */
export const duoColumns = [
  { slug: 'business', title: 'Business' },
  { slug: 'technology', title: 'Technology' },
]
/** Three compact lists */
export const trioColumns = [
  { slug: 'education', title: 'Education' },
  { slug: 'health', title: 'Health' },
  { slug: 'sports', title: 'Sport' },
]

/**
 * "Keep reading" tabs under every article (English). Tabs with fewer than 4 stories are hidden,
 * and a tab is skipped when the article itself belongs to it.
 * kind 'latest' = newest stories, 'section' = the article's own section, otherwise the listed category slugs.
 * To feature another category, add e.g. { id: 'travel', label: 'Travel', slugs: ['travel-tourism'] }.
 */
export const keepReadingTabs: { id: string; label?: string; kind?: 'latest' | 'section'; slugs?: string[] }[] = [
  { id: 'latest', label: 'Latest', kind: 'latest' },
  { id: 'section', kind: 'section' },
  { id: 'articles', label: 'Articles & Guides', slugs: ['articles'] },
  { id: 'picks', label: "Editor's Picks", slugs: ['featured'] },
  { id: 'opinion', label: 'Opinion', slugs: ['opinion', 'editorial', 'analysis'] },
]
