import type { AnchorHTMLAttributes } from 'react'

/**
 * Plain <a> links. A news page has hundreds of links; rendering them as React client
 * components (next/link) means hundreds of components to hydrate and a much bigger page.
 * Pages are cached at the edge, so a normal navigation is just as fast — and lighter on phones.
 */
export default function Link({ href, prefetch: _prefetch, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  return <a href={href} {...props} />
}
