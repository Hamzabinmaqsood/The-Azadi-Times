import { notFound, permanentRedirect } from 'next/navigation'

/** WordPress home pagination (/page/2/) → /latest/page/2/ */
export default async function OldHomePagination({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params
  if (!/^\d+$/.test(n)) notFound()
  permanentRedirect(Number(n) > 1 ? `/latest/page/${n}/` : '/latest/')
}
