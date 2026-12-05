'use client'

/**
 * Filter tabs for the "Keep reading" block under articles. Every panel is rendered on the server
 * (so all links are in the HTML for Google); the tabs only switch which one is visible.
 */
import { type ReactNode, useId, useState } from 'react'

export function StoryTabs({ title, tabs, panels }: { title: string; tabs: { id: string; label: string; href?: string; more?: string }[]; panels: ReactNode[] }) {
  const [active, setActive] = useState(0)
  const uid = useId()
  const cur = tabs[active]
  return (
    <div className="story-tabs">
      <div className="story-tabs__head">
        <h2 className="section-head__title">{title}</h2>
        <div className="story-tabs__list" role="tablist" aria-label={title}>
          {tabs.map((t, i) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${uid}-t${i}`}
              aria-selected={i === active}
              aria-controls={`${uid}-p${i}`}
              tabIndex={i === active ? 0 : -1}
              className={`story-tabs__tab${i === active ? ' is-active' : ''}`}
              onClick={() => setActive(i)}
              onKeyDown={(e) => {
                const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
                const fwd = rtl ? 'ArrowLeft' : 'ArrowRight'
                const back = rtl ? 'ArrowRight' : 'ArrowLeft'
                if (e.key !== fwd && e.key !== back) return
                const n = (i + (e.key === fwd ? 1 : -1) + tabs.length) % tabs.length
                setActive(n)
                document.getElementById(`${uid}-t${n}`)?.focus()
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      {panels.map((p, i) => (
        <div key={tabs[i]?.id ?? i} role="tabpanel" id={`${uid}-p${i}`} aria-labelledby={`${uid}-t${i}`} hidden={i !== active} className="story-tabs__panel">
          {p}
        </div>
      ))}
      {cur?.href && (
        <p className="story-tabs__more">
          <a href={cur.href} className="kicker">{cur.more}</a>
        </p>
      )}
    </div>
  )
}
