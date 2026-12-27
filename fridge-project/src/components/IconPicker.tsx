import { useState } from 'react'
import { ICON_OPTIONS, toFeltValue, parseFeltValue } from '../lib/feltAssets'
import styles from './IconPicker.module.css'

/**
 * 펠트 재료 아이콘 선택 바텀시트.
 * - 48 대표 펠트 아이콘(webp) 그리드 + 한국어 라벨 검색.
 * - 선택 시 "felt:{iconId}"로 저장(스키마 변경 없이 iconId 분리). 즉시 반영.
 * - 직접 이모지 입력은 보조 고급 옵션(레거시/사용자 지정 이모지 대응).
 * - 추천(자동 매핑) 아이콘 되돌리기 제공.
 */
export default function IconPicker({ current, suggested, onSelect, onClose }: {
  current: string
  suggested?: string           // 자동 추천(재료/카테고리) — 되돌리기용(이모지 또는 felt:)
  onSelect: (icon: string) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [customOpen, setCustomOpen] = useState(false)

  const currentIconId = parseFeltValue(current)
  const q = query.trim()
  const list = q ? ICON_OPTIONS.filter(o => o.label.includes(q) || o.id.includes(q.toLowerCase())) : ICON_OPTIONS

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

        <input
          className={styles.search}
          placeholder="🔍 이름으로 검색 (예: 양파)"
          value={query}
          onChange={e => setQuery(e.target.value)}
          aria-label="아이콘 검색"
        />

        <div className={styles.grid}>
          {list.map(opt => (
            <button
              key={opt.id}
              className={`${styles.iconBtn} ${opt.id === currentIconId ? styles.iconBtnActive : ''}`}
              onClick={() => { onSelect(toFeltValue(opt.id)); onClose() }}
              aria-label={opt.label}
              aria-pressed={opt.id === currentIconId}
              title={opt.label}
            >
              <img src={opt.src} alt="" width={40} height={40} loading="lazy" />
            </button>
          ))}
          {list.length === 0 && <p className={styles.empty}>검색 결과가 없어요</p>}
        </div>

        {/* 보조: 이모지 직접 입력(고급) */}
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
            직접 이모지 입력 (고급)
          </button>
        )}
      </div>
    </div>
  )
}
