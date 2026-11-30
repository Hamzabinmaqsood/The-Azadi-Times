'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from '@/components/Link'
import { usePathname } from 'next/navigation'
import { ChevronLeft, ChevronRight, CloseIcon, MenuIcon, MoonIcon, SunIcon, UserIcon } from '../Icons'

/** Sticky section bar: shows a mini logo once stuck, arrow buttons on desktop, highlights the current section. */
export function SecNav({ children, mini }: { children: ReactNode; mini: ReactNode }) {
  const navRef = useRef<HTMLElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  const path = usePathname()

  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const sentinel = document.createElement('div')
    sentinel.style.height = '1px'
    nav.before(sentinel)
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting), { rootMargin: '0px 0px 0px 0px' })
    io.observe(sentinel)
    return () => {
      io.disconnect()
      sentinel.remove()
    }
  }, [])

  // mark the active section + keep it in view
  useEffect(() => {
    const list = listRef.current?.querySelector('ul')
    if (!list) return
    let best: HTMLAnchorElement | null = null
    let bestLen = 0
    list.querySelectorAll('a').forEach((a) => {
      a.removeAttribute('aria-current')
      const href = a.getAttribute('href') || ''
      if (href !== '/' && path.startsWith(href) && href.length > bestLen) {
        best = a
        bestLen = href.length
      }
    })
    const el = best as HTMLAnchorElement | null
    el?.setAttribute('aria-current', 'page')
    if (el) list.scrollTo({ left: el.offsetLeft - 24, behavior: 'instant' as ScrollBehavior })
  }, [path])

  const scroll = (dir: 1 | -1) => {
    const list = listRef.current?.querySelector('ul')
    list?.scrollBy({ left: dir * list.clientWidth * 0.7, behavior: 'smooth' })
  }

  return (
    <nav ref={navRef} className={`secnav${stuck ? ' is-stuck' : ''}`} aria-label="Sections">
      <div className="container secnav__inner">
        <span className="secnav__mini">{mini}</span>
        <button type="button" className="icon-btn secnav__arrow" onClick={() => scroll(-1)} aria-label="Scroll sections left">
          <ChevronLeft size={18} />
        </button>
        <div ref={listRef} className="secnav__scroll">
          {children}
        </div>
        <button type="button" className="icon-btn secnav__arrow" onClick={() => scroll(1)} aria-label="Scroll sections right">
          <ChevronRight size={18} />
        </button>
      </div>
    </nav>
  )
}

/** Full-screen section menu (content is rendered on the server and passed in). */
export function MenuDrawer({ children, label = 'Menu' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const path = usePathname()
  useEffect(() => setOpen(false), [path])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])
  return (
    <>
      <button type="button" className="icon-btn" aria-label={label} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(true)}>
        <MenuIcon />
      </button>
      <div className="drawer" id="site-menu" hidden={!open} role="dialog" aria-modal="true" aria-label="Site menu">
        <button type="button" className="drawer__scrim" aria-label="Close menu" onClick={() => setOpen(false)} tabIndex={-1} />
        <div className="drawer__panel">
          <div className="drawer__head">
            <strong>Sections</strong>
            <button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setOpen(false)} autoFocus>
              <CloseIcon />
            </button>
          </div>
          {children}
        </div>
      </div>
    </>
  )
}

function readNameCookie(): string | null {
  const m = document.cookie.match(/(?:^|;\s*)at_name=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : null
}

/** Shows "Sign in" or the reader's first name. Client-side so every page stays fully cached. */
export function AccountLink({ compact = false }: { compact?: boolean }) {
  const [name, setName] = useState<string | null>(null)
  useEffect(() => setName(readNameCookie()), [])
  if (compact)
    return (
      <Link href={name ? '/account/' : '/account/signin/'} className="icon-btn" aria-label={name ? `Your account (${name})` : 'Sign in'}>
        <UserIcon />
      </Link>
    )
  return name ? <Link href="/account/">Hi, {name}</Link> : <Link href="/account/signin/">Sign in</Link>
}

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null)
  useEffect(() => setDark(document.documentElement.dataset.theme === 'dark'), [])
  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light')
    } catch {}
  }
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title="Light / dark">
      {dark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
    </button>
  )
}
