import { useEffect, useState } from 'react'
import basketBackImg from '../../assets/basket-final-back.png'
import basketFrontImg from '../../assets/basket-final-front.png'
import styles from './BasketIllustration.module.css'

export interface BasketItem {
  id: string
  icon: string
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

// viewBox 0 0 768 580  — matches basket-final-back/front.png (768×580)
//
// LAYER ORDER:
//   1. basket-final-back.png  (handles + back body)
//   2. Items                  (아이콘; 아랫부분은 front 패널에 가려짐)
//   3. basket-final-front.png (front wicker panel covers item bottoms)
//
// 슬롯 [x, y, size]. y를 바구니 입구(~y230)까지 낮춰 아이콘 밑동이 front 패널에 자연히 가려지게.
// 4개 이상은 뒷줄(위·작게)+앞줄(아래·크게) 2줄 클러스터로 가득 찬 느낌. 그리기 순서=뒷줄 먼저.
type Slot = [number, number, number]
const LAYOUTS: Record<number, Slot[]> = {
  1: [[384, 214, 168]],
  2: [[300, 216, 158], [468, 216, 158]],
  3: [[240, 220, 150], [384, 210, 160], [528, 220, 150]],
  4: [[318, 184, 128], [450, 184, 128], [252, 234, 158], [516, 234, 158]],
  5: [[302, 180, 122], [466, 180, 122], [226, 236, 150], [384, 242, 156], [542, 236, 150]],
  6: [[286, 176, 118], [398, 176, 118], [514, 180, 118], [230, 238, 146], [360, 244, 150], [502, 238, 146]],
}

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
  const positions = LAYOUTS[totalSlots] ?? []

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

      {/* ══ LAYER 2: ITEM ICONS — 밑동이 front 패널에 가려짐 ══ */}
      {shownIcons.map((item, i) => {
        const pos = positions[i]
        if (!pos) return null
        const isNew = item.id === newItemId
        return (
          <text
            key={item.id}
            x={pos[0]}
            y={pos[1]}
            fontSize={pos[2]}
            fill="black"
            textAnchor="middle"
            dominantBaseline="central"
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
