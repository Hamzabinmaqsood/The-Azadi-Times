'use client'

import Link from '@/components/Link'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container empty">
      <h1>Something went wrong</h1>
      <p>We couldn’t load this page just now. Please try again in a moment.</p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
        <button className="btn btn-red" onClick={reset}>Try again</button>
        <Link href="/" className="btn btn-ghost">Homepage</Link>
      </div>
    </div>
  )
}
