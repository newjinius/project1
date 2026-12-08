export default function DiaryPage() {
  return (
    <div className="page">
      <header className="page-header">
        <h1 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 'var(--font-weight-bold)' }}>📊 경영일지</h1>
      </header>
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, textAlign: 'center', color: 'var(--color-text-secondary)' }}>
        <span style={{ fontSize: 56 }}>📊</span>
        <p>준비 중</p>
        <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>통계 고도화는 2차 개발 예정</p>
      </div>
    </div>
  )
}
