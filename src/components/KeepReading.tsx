/** "Keep reading" block under articles: tabbed story grids (Latest / this section / Articles / Picks …). */
import type { Story } from '@/lib/types'
import { StoryCard } from './Story'
import { StoryTabs } from './client/Tabs'

export interface ReadingTab { id: string; label: string; href?: string; more?: string; stories: Story[] }

export function KeepReading({ title, tabs, now }: { title: string; tabs: ReadingTab[]; now: number }) {
  const usable = tabs.filter((t) => t.stories.length >= 4)
  if (!usable.length) return null
  return (
    <section className="container section keep-reading" aria-label={title}>
      <StoryTabs
        title={title}
        tabs={usable.map(({ id, label, href, more }) => ({ id, label, href, more }))}
        panels={usable.map((t) => (
          <div key={t.id} className="grid grid-4">
            {t.stories.slice(0, 8).map((s) => (
              <StoryCard key={s.id} story={s} now={now} size="sm" sizes="(min-width: 900px) 300px, 90vw" />
            ))}
          </div>
        ))}
      />
    </section>
  )
}
