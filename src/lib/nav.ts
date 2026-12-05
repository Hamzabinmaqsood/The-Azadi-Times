/** Only same-site paths; new accounts land on the welcome screen first. */
export function safeNext(next: string, welcome = false) {
  const n = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/account/'
  return welcome ? `/account/?welcome=1&next=${encodeURIComponent(n)}` : n
}
