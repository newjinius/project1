export function getToday(): Date {
  /* Returns midnight KST as a Date */
  const now = new Date()
  const kst = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Seoul' }))
  return new Date(kst.getFullYear(), kst.getMonth(), kst.getDate())
}

export function formatDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-').map(Number)
  return `${m}/${d}`
}

export function getDaysRemaining(isoDate: string): number {
  const today = getToday()
  const target = new Date(isoDate)
  return Math.floor((target.getTime() - today.getTime()) / 86400000)
}

export function formatDaysRemaining(isoDate: string): string {
  const r = getDaysRemaining(isoDate)
  if (r < 0) return `D+${Math.abs(r)}`
  if (r === 0) return 'D-day'
  return `D-${r}`
}

export function formatRegisteredAt(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} 등록`
}
