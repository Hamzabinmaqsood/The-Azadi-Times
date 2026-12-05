import { getImageProps } from 'next/image'
import { preload as preloadResource } from 'react-dom'
import Link from '@/components/Link'
import type { Story, StoryImage as Img } from '@/lib/types'
import { smartDate } from '@/lib/format'
import { href as edHref, isUrdu, t } from '@/lib/i18n'
import { ImageIcon, PlayIcon } from './Icons'

export const pillarClass = (s?: Pick<Story, 'category'>) => `pl-${s?.category?.pillar ?? 'news'}`

/**
 * The Azadi Times nameplate (official maple-leaf logo).
 * One bright-red artwork that reads well on white, dark mode and the navy footer.
 */
export function Wordmark({ size = 'lg', onDark = false }: { size?: 'lg' | 'sm' | 'md'; onDark?: boolean }) {
  return (
    <Link href={edHref('/')} className={`logo logo--${size}${onDark ? ' logo--on-dark' : ''}`} aria-label={isUrdu() ? 'دی آزادی ٹائمز اردو — سرورق' : 'The Azadi Times — home'}>
      <span className="logo__img" role="img" aria-label="The Azadi Times" />
      {isUrdu() && <span className="logo__ed" lang="ur">اردو</span>}
    </Link>
  )
}

export function StoryImage({
  image,
  sizes,
  ratio,
  preload = false,
  quality = 60,
  video = false,
}: {
  image?: Img
  sizes: string
  ratio?: 'wide' | 'square' | 'tall'
  preload?: boolean
  quality?: number
  video?: boolean
}) {
  let img: React.ReactNode = (
    <div className="media__fallback">
      <ImageIcon />
    </div>
  )
  if (image) {
    // Optimised, responsive <img> rendered on the server — no client-side image component to hydrate
    // Fixed-size thumbnails ("140px") need only a 1x/2x pair; fluid images get a short responsive srcset
    const fixed = /^(\d+)px$/.exec(sizes)
    const { props } = fixed
      ? getImageProps({ src: image.src, alt: image.alt || '', width: Number(fixed[1]), height: Math.round(Number(fixed[1]) * 0.75), quality })
      : getImageProps({ src: image.src, alt: image.alt || '', fill: true, sizes, quality })
    if (preload) preloadResource(props.src, { as: 'image', imageSrcSet: props.srcSet, imageSizes: props.sizes, fetchPriority: 'high' })
    const { style: _style, width: _w, height: _h, ...rest } = props
    img = <img {...rest} alt={image.alt || ''} loading={preload ? 'eager' : 'lazy'} fetchPriority={preload ? 'high' : undefined} decoding={preload ? 'auto' : 'async'} />
  }
  return (
    <div className={`media${ratio ? ` media--${ratio}` : ''}`}>
      {img}
      {video && (
        <span className="media__play">
          <PlayIcon size={18} />
        </span>
      )}
    </div>
  )
}

export function Kicker({ story, label }: { story: Story; label?: string }) {
  const c = story.category
  if (!c && !label) return null
  const star = story.premium ? <span className="premium-star" title="Azadi Premium" aria-label="Premium">★</span> : null
  return c ? (
    <Link href={c.path} className="kicker">
      {star}
      {label ?? c.short}
    </Link>
  ) : (
    <span className="kicker">{star}{label}</span>
  )
}

export function Meta({ story, now, showAuthor = false, showTime = true }: { story: Story; now: number; showAuthor?: boolean; showTime?: boolean }) {
  if (!showAuthor && !showTime) return null
  return (
    <p className="meta">
      {showAuthor && <span>{story.author.name}</span>}
      {showTime && <time dateTime={story.date}>{smartDate(story.date, now)}</time>}
      {story.readingTime ? <span>{story.readingTime} {t('min read')}</span> : null}
    </p>
  )
}

type Variant = 'stack' | 'row' | 'row-left' | 'text'
type Size = 'xxl' | 'xl' | 'lg' | 'md' | 'sm' | 'xs'

export function StoryCard({
  story,
  now,
  variant = 'stack',
  size = 'md',
  as: H = 'h3',
  image = true,
  excerpt = false,
  kicker = true,
  meta = true,
  author = false,
  sizes = '(min-width: 900px) 25vw, 90vw',
  ratio,
  preload = false,
  quality,
  divided = false,
  subs,
  video = false,
}: {
  story: Story
  now: number
  variant?: Variant
  size?: Size
  as?: 'h2' | 'h3' | 'h4'
  image?: boolean
  excerpt?: boolean
  kicker?: boolean
  meta?: boolean
  author?: boolean
  sizes?: string
  ratio?: 'wide' | 'square' | 'tall'
  preload?: boolean
  quality?: number
  divided?: boolean
  subs?: Story[]
  video?: boolean
}) {
  const showImage = image && variant !== 'text'
  const cls = ['card', pillarClass(story), variant === 'row' && 'card--row', variant === 'row-left' && 'card--row card--row-left', divided && 'card--divided'].filter(Boolean).join(' ')
  const img = showImage ? <StoryImage image={story.image} sizes={variant.startsWith('row') ? '140px' : sizes} ratio={ratio} preload={preload} quality={quality} video={video} /> : null
  return (
    <article className={cls}>
      {variant !== 'row' && img}
      <div className="card__body">
        {kicker && <Kicker story={story} />}
        <H className={`hl hl-${size}`}>
          <Link href={story.path} className="card__link">
            {story.title}
          </Link>
        </H>
        {excerpt && story.excerpt && <p className={size === 'xxl' || size === 'xl' ? 'dek' : 'card__excerpt'}>{story.excerpt}</p>}
        {meta && <Meta story={story} now={now} showAuthor={author} />}
        {subs && subs.length > 0 && (
          <ul className="card__sub">
            {subs.map((s) => (
              <li key={s.id}>
                <Link href={s.path}>{s.title}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {variant === 'row' && img}
    </article>
  )
}

export function SectionHead({
  title,
  href,
  subs,
  dek,
  more,
  as: H = 'h2',
  pillar,
}: {
  title: string
  href?: string
  subs?: { label: string; href: string }[]
  dek?: string
  more?: string | false
  as?: 'h1' | 'h2'
  pillar?: string
}) {
  more ??= t('More')
  return (
    <div className={`section-head${pillar ? ` pl-${pillar}` : ''}`}>
      <H className="section-head__title">{href ? <Link href={href}>{title}</Link> : title}</H>
      {subs && subs.length > 0 && (
        <ul className="section-head__subs">
          {subs.map((s) => (
            <li key={s.href}>
              <Link href={s.href}>{s.label}</Link>
            </li>
          ))}
        </ul>
      )}
      {href && more !== false && (
        <Link href={href} className="section-head__more" aria-label={`${more} ${title}`}>
          {more} <span aria-hidden="true">{isUrdu() ? '←' : '→'}</span>
        </Link>
      )}
      {dek && <p className="section-head__dek">{dek}</p>}
    </div>
  )
}
