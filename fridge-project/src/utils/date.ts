export function getToday(): Date {
  /* 사용자 기기 달력 기준 자정 (시각 성분 제거) */
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export function formatDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-').map(Number)
  return `${m}/${d}`
}

// 소비기한은 날짜만 입력됨 → 시각이 아닌 '달력 날짜' 기준 비교(TZ/시각 영향 제거).
// 모든 화면이 이 함수를 공통 사용해 D-day 표시를 통일한다.
export function getDaysRemaining(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return 0
  const target = new Date(y, m - 1, d)
  const today = getToday()
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

// D-day 라벨 통일 (D-3 / D-day / D+2)
export function formatDday(isoDate: string): string {
  const r = getDaysRemaining(isoDate)
  if (r < 0) return `D+${Math.abs(r)}`
  if (r === 0) return 'D-day'
  return `D-${r}`
}

export function formatDaysRemaining(isoDate: string): string {
  return formatDday(isoDate)
}

export function formatRegisteredAt(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} 등록`
}
