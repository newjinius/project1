import { useState } from 'react'
import { ICON_GROUPS, ALL_ICONS } from '../lib/iconCatalog'
import styles from './IconPicker.module.css'

/** 재료 아이콘 선택 바텀시트. 현재 선택 아이콘 하이라이트 + 카테고리 탭 + 이모지 직접입력(보조). */
export default function IconPicker({ current, suggested, onSelect, onClose }: {
  current: string
  suggested?: string           // 자동 추천(재료/카테고리 기반) 아이콘 — 되돌리기용
  onSelect: (icon: string) => void
  onClose: () => void
}) {
  const [tab, setTab] = useState<string>('all')
  const [customOpen, setCustomOpen] = useState(false)

  const icons = tab === 'all'
    ? ALL_ICONS
    : (ICON_GROUPS.find(g => g.category === tab)?.icons ?? [])

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.sheet} onClick={e => e.stopPropagation()}>
        <div className={styles.handle} />
        <div className={styles.header}>
          <h3 className={styles.title}>아이콘 선택</h3>
          {suggested && suggested !== current && (
            <button className={styles.resetBtn} onClick={() => { onSelect(suggested); onClose() }}>
              ↺ 추천 아이콘
            </button>
          )}
        </div>

        {/* 카테고리 탭 */}
        <div className={styles.tabs}>
          <button className={`${styles.tab} ${tab === 'all' ? styles.tabActive : ''}`} onClick={() => setTab('all')}>전체</button>
          {ICON_GROUPS.map(g => (
            <button key={g.category} className={`${styles.tab} ${tab === g.category ? styles.tabActive : ''}`} onClick={() => setTab(g.category)}>
              {g.label}
            </button>
          ))}
        </div>

        {/* 아이콘 그리드 */}
        <div className={styles.grid}>
          {icons.map((ic, i) => (
            <button
              key={`${ic}-${i}`}
              className={`${styles.iconBtn} ${ic === current ? styles.iconBtnActive : ''}`}
              onClick={() => { onSelect(ic); onClose() }}
              aria-label={`아이콘 ${ic}`}
              aria-pressed={ic === current}
            >
              {ic}
            </button>
          ))}
        </div>

        {/* 보조: 이모지 직접 입력 */}
        {customOpen ? (
          <div className={styles.customRow}>
            <input
              className={styles.customInput}
              placeholder="이모지 직접 입력"
              autoFocus
              onChange={e => {
                const chars = [...e.target.value]
                if (chars.length > 0) { onSelect(chars[chars.length - 1]); onClose() }
              }}
            />
          </div>
        ) : (
          <button className={styles.customToggle} onClick={() => setCustomOpen(true)}>
            직접 이모지 입력
          </button>
        )}
      </div>
    </div>
  )
}
