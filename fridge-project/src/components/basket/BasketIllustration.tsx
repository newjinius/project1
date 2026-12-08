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
//   2. Items                  (emoji poke out of basket top naturally)
//   3. basket-final-front.png (front wicker panel covers item bottoms)
//
// Slot y ≈ 192 (scaled from original y=63 in 190px height → 63/190*580≈192)
// Slot x range scaled from 320px → 768px (×2.4)
const SLOT_POSITIONS: [number, number][][] = [
  [],
  [[384, 192]],
  [[276, 192], [492, 192]],
  [[211, 192], [384, 192], [557, 192]],
  [[178, 192], [298, 192], [470, 192], [590, 192]],
]

export function BasketIllustration({
  items = [],
  width = 90,
  isDragOver = false,
  isExpanded = false,
  newItemId = null,
  maxIcons = 3,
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

  const shownIcons = items.slice(0, maxIcons)
  const overflowCount = items.length - shownIcons.length
  const totalSlots = Math.min(shownIcons.length + (overflowCount > 0 ? 1 : 0), 4)
  const positions = SLOT_POSITIONS[totalSlots]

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

      {/* ══ LAYER 2: ITEM ICONS — natural overflow at basket top ══ */}


      {shownIcons.map((item, i) => {
        const pos = positions?.[i]
        if (!pos) return null
        const isNew = item.id === newItemId
        return (
          <text
            key={item.id}
            x={pos[0]}
            y={pos[1]}
            fontSize="125"
            fill="black"
            textAnchor="middle"
            dominantBaseline="middle"
            className={isNew ? styles.itemPopIn : undefined}
          >
            {item.icon}
          </text>
        )
      })}

      {/* Overflow badge */}
      {overflowCount > 0 && positions?.[shownIcons.length] && (() => {
        const p = positions[shownIcons.length]
        return (
          <>
            <circle cx={p[0]} cy={p[1]} r="43"
              fill="#C9971E" stroke="#8A6218" strokeWidth="3" />
            <text
              x={p[0]} y={p[1] + 2}
              fontSize="36" textAnchor="middle" dominantBaseline="middle"
              fill="white" fontWeight="bold"
            >+{overflowCount + 1}</text>
          </>
        )
      })()}

      {/* ══ LAYER 3: basket-final-front.png (front wicker panel) ══ */}
      <image href={basketFrontImg} x="0" y="0" width="768" height="580" />
    </svg>
  )
}
