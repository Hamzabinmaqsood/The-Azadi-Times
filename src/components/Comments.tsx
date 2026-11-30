import type { Comment } from '@/lib/types'
import { formatDate, initials } from '@/lib/format'

function Thread({ all, parent }: { all: Comment[]; parent: number }) {
  const list = all.filter((c) => c.parent === parent)
  if (!list.length) return null
  return (
    <ol className="comment-list">
      {list.map((c) => (
        <li key={c.id} id={`comment-${c.id}`}>
          <div className="comment">
            <span className="avatar">{c.avatar ? <img src={c.avatar} alt="" width={40} height={40} loading="lazy" /> : initials(c.author)}</span>
            <div>
              <div className="comment__head">
                <b>{c.author}</b>
                <time dateTime={c.date}>{formatDate(c.date)}</time>
              </div>
              <div className="comment__body" dangerouslySetInnerHTML={{ __html: c.html }} />
            </div>
          </div>
          <Thread all={all} parent={c.id} />
        </li>
      ))}
    </ol>
  )
}

export function Comments({ comments }: { comments: Comment[] }) {
  if (!comments.length) return <p className="meta">No comments yet — start the conversation.</p>
  return <Thread all={comments} parent={0} />
}
