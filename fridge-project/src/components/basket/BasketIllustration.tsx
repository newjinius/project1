import { useEffect, useState } from 'react'
import basketLayout from '../../data/felt/basket-layout.json'
import { ingredientImage, FELT_BASE } from '../../lib/feltAssets'
import styles from './BasketIllustration.module.css'

export interface BasketItem {
  id: string
  icon: string
  ingredientId?: string | null
  categoryId?: string | null
}

interface Props {
  items?: BasketItem[]
  width?: number
  isDragOver?: boolean
  isExpanded?: boolean
  newItemId?: string | null
  maxIcons?: number
  className?: string
}

// 펠트 바구니 레이어(768×580): back → 재료 webp → front.
// 슬롯 좌표는 basket-layout.json(새 입구 곡률에 맞춘 centerX,centerY,size).
const basketBackImg = `${FELT_BASE}/${basketLayout.back}`
const basketFrontImg = `${FELT_BASE}/${basketLayout.front}`
type Slot = [number, number, number]
const LAYOUTS = basketLayout.slots as unknown as Record<string, Slot[]>

export function BasketIllustration({
  items = [],
  width = 90,
  isDragOver = false,
  isExpanded = false,
  newItemId = null,
  maxIcons = 5,
  className = '',
}: Props) {
  const [bouncing, setBouncing] = useState(false)

  useEffect(() => {
    if (!newItemId) return
    setBouncing(true)
    const t = setTimeout(() => setBouncing(false), 550)
    return () => clearTimeout(t)
  }, [newItemId])

  const height = Math.round(width * 580 / 768)

  const cap = Math.min(maxIcons, 6)
  const hasOverflow = items.length > cap
  // overflow면 아이콘 (cap-1)개 + badge 1칸, 아니면 전부 표시
  const iconCount = hasOverflow ? cap - 1 : Math.min(items.length, cap)
  const shownIcons = items.slice(0, iconCount)
  const overflowCount = items.length - iconCount
  const totalSlots = Math.min(iconCount + (hasOverflow ? 1 : 0), 6)
  const positions = LAYOUTS[String(totalSlots)] ?? []

  const svgClass = [
    styles.basket,
    isDragOver && styles.dragOver,
    isExpanded && styles.expanded,
    bouncing && styles.bounce,
    className,
  ].filter(Boolean).join(' ')

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 768 580"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={svgClass}
      aria-hidden="true"
    >
      {/* ══ LAYER 1: basket-final-back.png (handles + back body) ══ */}
      <image href={basketBackImg} x="0" y="0" width="768" height="580" />

      {/* ══ LAYER 2: ITEM ICONS (펠트 webp, 없으면 이모지) — 밑동이 front에 가려짐 ══ */}
      {shownIcons.map((item, i) => {
        const pos = positions[i]
        if (!pos) return null
        const isNew = item.id === newItemId
        const src = ingredientImage(item.ingredientId, item.categoryId)
        const s = pos[2]
        if (src) {
          return (
            <image
              key={item.id}
              href={src}
              x={pos[0] - s / 2}
              y={pos[1] - s / 2}
              width={s}
              height={s}
              preserveAspectRatio="xMidYMid meet"
              className={isNew ? styles.itemPopIn : undefined}
            />
          )
        }
        return (
          <text
            key={item.id}
            x={pos[0]} y={pos[1]} fontSize={s * 0.72}
            fill="black" textAnchor="middle" dominantBaseline="central"
            className={isNew ? styles.itemPopIn : undefined}
          >
            {item.icon}
          </text>
        )
      })}

      {/* Overflow badge — 숨겨진 나머지 개수 */}
      {hasOverflow && positions[iconCount] && (() => {
        const p = positions[iconCount]
        return (
          <>
            <circle cx={p[0]} cy={p[1]} r="46"
              fill="#C9971E" stroke="#8A6218" strokeWidth="3" />
            <text
              x={p[0]} y={p[1] + 3}
              fontSize="40" textAnchor="middle" dominantBaseline="middle"
              fill="white" fontWeight="bold"
            >+{overflowCount}</text>
          </>
        )
      })()}

      {/* ══ LAYER 3: basket-final-front.png (front wicker panel) ══ */}
      <image href={basketFrontImg} x="0" y="0" width="768" height="580" />
    </svg>
  )
}
