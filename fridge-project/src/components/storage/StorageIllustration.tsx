import { useState } from 'react'
import type { CompartmentMode } from '../../db/types'

export interface CompartmentInfo {
  id: string
  name: string
  mode: CompartmentMode
  stockCount: number
  urgentCount: number
}

interface Props {
  layoutPreset: string
  bodyColor: string
  compartments: CompartmentInfo[]
  onSectionClick?: (compartmentId: string) => void
  size?: 'sm' | 'md'
}

const SECTION_FILL: Record<CompartmentMode, string> = {
  fridge:    '#D6EDE6',
  freezer:   '#C4D9EE',
  kimchi:    '#F0D4C4',
  room_temp: '#EDD8A8',
}
const SECTION_STROKE: Record<CompartmentMode, string> = {
  fridge:    '#AACFC4',
  freezer:   '#98BEDD',
  kimchi:    '#D9B09C',
  room_temp: '#D4B87C',
}
const HANDLE = '#8A7E76'
const TEXT_MAIN = '#7A5040'
const TEXT_SUB  = '#7A7A7A'

/* Darken hex by mixing with black */
function darken(hex: string, amt = 0.15): string {
  const n = parseInt(hex.replace('#', ''), 16)
  const r = Math.max(0, ((n >> 16) & 0xff) - Math.round(255 * amt))
  const g = Math.max(0, ((n >> 8)  & 0xff) - Math.round(255 * amt))
  const b = Math.max(0,  (n        & 0xff) - Math.round(255 * amt))
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}

function Section({ x, y, w, h, rx = 7, comp, onClick }: {
  x: number; y: number; w: number; h: number; rx?: number
  comp: CompartmentInfo | undefined
  onClick?: () => void
}) {
  const [pressed, setPressed] = useState(false)
  const [hovered, setHovered] = useState(false)
  const mode = comp?.mode ?? 'fridge'
  const fill   = SECTION_FILL[mode]
  const stroke = SECTION_STROKE[mode]
  const cx = x + w / 2
  const cy = y + h / 2 - (comp && comp.stockCount > 0 ? 5 : 0)

  function handleClick() {
    if (!onClick) return
    setPressed(true)
    setTimeout(() => { setPressed(false); onClick() }, 200)
  }

  const borderWidth    = pressed ? 3.5  : hovered ? 2.5  : 1.5
  const borderStroke   = pressed ? darken(stroke, 0.18) : hovered ? darken(stroke, 0.08) : stroke

  return (
    <g
      onClick={handleClick}
      onMouseEnter={onClick ? () => setHovered(true) : undefined}
      onMouseLeave={onClick ? () => { setHovered(false); setPressed(false) } : undefined}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <rect
        x={x} y={y} width={w} height={h} rx={rx}
        fill={fill}
        stroke={borderStroke}
        strokeWidth={borderWidth}
        style={{ transition: 'stroke-width 0.15s ease, stroke 0.15s ease' }}
      />
      {/* Gloss highlight */}
      <rect
        x={x + 3} y={y + 3} width={w - 6} height={Math.min(16, h * 0.25)} rx={5}
        fill="rgba(255,255,255,0.22)" />
      {comp && comp.stockCount > 0 && (
        <text
          x={cx} y={cy}
          textAnchor="middle" dominantBaseline="middle"
          fontSize="12" fontWeight="700" fill={TEXT_MAIN}
          fontFamily="-apple-system,sans-serif">
          {comp.stockCount}
        </text>
      )}
      {comp && (
        <text
          x={cx} y={y + h - 11}
          textAnchor="middle" dominantBaseline="middle"
          fontSize="9" fill={TEXT_SUB}
          fontFamily="-apple-system,sans-serif">
          {comp.name}
        </text>
      )}
      {/* urgentCount: left corner to avoid handle overlap on right */}
      {comp && comp.urgentCount > 0 && (
        <>
          <circle cx={x + 9} cy={y + 10} r="8" fill="#DEB4A3" />
          <text
            x={x + 9} y={y + 10}
            textAnchor="middle" dominantBaseline="middle"
            fontSize="8" fontWeight="700" fill={TEXT_MAIN}
            fontFamily="-apple-system,sans-serif">
            {comp.urgentCount}
          </text>
        </>
      )}
    </g>
  )
}

function Handle({ x, y, w, h, rx = 2 }: { x:number; y:number; w:number; h:number; rx?:number }) {
  return <rect x={x} y={y} width={w} height={h} rx={rx} fill={HANDLE} />
}

function Feet({ bodyColor }: { bodyColor: string }) {
  const dark = darken(bodyColor, 0.2)
  return (
    <>
      <rect x="14" y="156" width="11" height="5" rx="2.5" fill={dark} />
      <rect x="85" y="156" width="11" height="5" rx="2.5" fill={dark} />
    </>
  )
}

/* ── Layouts ── */

function Portrait({ bodyColor, children }: { bodyColor: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 110 162" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      {/* Drop shadow */}
      <ellipse cx="55" cy="162" rx="45" ry="4" fill="rgba(0,0,0,0.10)" />
      {/* Body */}
      <rect x="0" y="0" width="110" height="158" rx="12" fill={bodyColor} />
      {/* Inner bevel */}
      <rect x="2" y="2" width="106" height="12" rx="10" fill="rgba(255,255,255,0.18)" />
      {children}
      <Feet bodyColor={bodyColor} />
    </svg>
  )
}

function Fridge1Door({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const c0 = compartments[0]
  return (
    <Portrait bodyColor={bodyColor}>
      <Section x={7} y={7} w={96} h={144} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
      <Handle x={91} y={58} w={5} h={35} />
    </Portrait>
  )
}

function Fridge2Door({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const [c0, c1] = compartments
  return (
    <Portrait bodyColor={bodyColor}>
      <Section x={7} y={7} w={96} h={88} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
      <Handle x={91} y={36} w={5} h={28} />
      <Section x={7} y={99} w={96} h={52} comp={c1} onClick={c1 ? () => onSectionClick?.(c1.id) : undefined} />
      <Handle x={91} y={117} w={5} h={18} />
    </Portrait>
  )
}

function Fridge3Door({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const [c0, c1, c2] = compartments
  return (
    <Portrait bodyColor={bodyColor}>
      <Section x={7}  y={7} w={45} h={88} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
      <Handle x={43} y={36} w={5} h={28} />
      <Section x={56} y={7} w={47} h={88} comp={c1} onClick={c1 ? () => onSectionClick?.(c1.id) : undefined} />
      <Handle x={95} y={36} w={5} h={28} />
      <Section x={7} y={99} w={96} h={52} comp={c2} onClick={c2 ? () => onSectionClick?.(c2.id) : undefined} />
      <Handle x={91} y={117} w={5} h={18} />
    </Portrait>
  )
}

function Fridge4Door({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const [c0, c1, c2, c3] = compartments
  return (
    <Portrait bodyColor={bodyColor}>
      <Section x={7}  y={7}  w={45} h={74} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
      <Handle x={43} y={30} w={5} h={22} />
      <Section x={56} y={7}  w={47} h={74} comp={c1} onClick={c1 ? () => onSectionClick?.(c1.id) : undefined} />
      <Handle x={95} y={30} w={5} h={22} />
      <Section x={7}  y={85} w={45} h={66} comp={c2} onClick={c2 ? () => onSectionClick?.(c2.id) : undefined} />
      <Handle x={43} y={110} w={5} h={18} />
      <Section x={56} y={85} w={47} h={66} comp={c3} onClick={c3 ? () => onSectionClick?.(c3.id) : undefined} />
      <Handle x={95} y={110} w={5} h={18} />
    </Portrait>
  )
}

function KimchiStand({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const [c0, c1, c2] = compartments
  const dark = darken(bodyColor, 0.12)
  return (
    <svg viewBox="0 0 110 162" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <ellipse cx="55" cy="162" rx="45" ry="4" fill="rgba(0,0,0,0.10)" />
      <rect x="0" y="0" width="110" height="158" rx="10" fill={bodyColor} />
      <rect x="2" y="2" width="106" height="10" rx="8" fill="rgba(255,255,255,0.18)" />
      {/* 3 drawers — vertical right-side handles to avoid stockCount overlap */}
      <Section x={7} y={6}  w={96} h={46} rx={6} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
      <Handle x={91} y={18} w={5} h={20} />
      <Section x={7} y={56} w={96} h={46} rx={6} comp={c1} onClick={c1 ? () => onSectionClick?.(c1.id) : undefined} />
      <Handle x={91} y={68} w={5} h={20} />
      <Section x={7} y={106} w={96} h={46} rx={6} comp={c2} onClick={c2 ? () => onSectionClick?.(c2.id) : undefined} />
      <Handle x={91} y={118} w={5} h={20} />
      {/* Feet */}
      <rect x="14" y="154" width="11" height="5" rx="2.5" fill={dark} />
      <rect x="85" y="154" width="11" height="5" rx="2.5" fill={dark} />
    </svg>
  )
}

function KimchiLid({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const c0 = compartments[0]
  const dark = darken(bodyColor, 0.14)
  return (
    <svg viewBox="0 0 160 112" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <ellipse cx="80" cy="112" rx="66" ry="4" fill="rgba(0,0,0,0.10)" />
      <rect x="0" y="10" width="160" height="98" rx="10" fill={bodyColor} />
      {/* Lid */}
      <rect x="0" y="0" width="160" height="22" rx="10" fill={dark} />
      <rect x="2" y="2" width="156" height="10" rx="8" fill="rgba(255,255,255,0.20)" />
      <Handle x={65} y={4} w={30} h={10} rx={5} />
      {/* Body section */}
      <Section x={7} y={26} w={146} h={78} rx={7} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
    </svg>
  )
}

function Freezer({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const c0 = compartments[0]
  const hasStock = !c0 || c0.stockCount === 0
  return (
    <Portrait bodyColor={bodyColor}>
      <Section x={7} y={7} w={96} h={144} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
      {hasStock && (
        <text x="55" y="74" textAnchor="middle" dominantBaseline="middle"
          fontSize="32" fontFamily="-apple-system,sans-serif">❄️</text>
      )}
      <Handle x={91} y={58} w={5} h={35} />
    </Portrait>
  )
}

function Pantry({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const dark = darken(bodyColor, 0.14)
  const count = Math.max(1, Math.min(compartments.length, 5))
  const SHELF = 5   // shelf board height
  const TOP   = 7
  const TOTAL = 144 // usable height (158 - TOP*2)
  const sH = Math.floor((TOTAL - SHELF * (count - 1)) / count)

  return (
    <svg viewBox="0 0 110 162" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <ellipse cx="55" cy="162" rx="45" ry="4" fill="rgba(0,0,0,0.10)" />
      <rect x="0" y="0" width="110" height="158" rx="10" fill={bodyColor} />
      {Array.from({ length: count - 1 }, (_, i) => (
        <rect key={i} x="4" y={TOP + (i + 1) * sH + i * SHELF} width="102" height={SHELF} rx="2" fill={dark} />
      ))}
      <rect x="2" y="2" width="106" height="10" rx="8" fill="rgba(255,255,255,0.18)" />
      {Array.from({ length: count }, (_, i) => {
        const comp = compartments[i]
        return (
          <Section
            key={i}
            x={7} y={TOP + i * (sH + SHELF)} w={96} h={sH} rx={6}
            comp={comp}
            onClick={comp ? () => onSectionClick?.(comp.id) : undefined}
          />
        )
      })}
      <rect x="10" y="154" width="8" height="6" rx="2" fill={dark} />
      <rect x="92" y="154" width="8" height="6" rx="2" fill={dark} />
    </svg>
  )
}

/* 3도어 변형 B: 위 1칸(넓은 냉장) + 아래 2칸(냉동 2개) */
function Fridge3DoorB({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const [c0, c1, c2] = compartments
  return (
    <Portrait bodyColor={bodyColor}>
      {/* 상단 1칸 (넓은 냉장) */}
      <Section x={7} y={7}  w={96} h={88} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
      <Handle x={91} y={36} w={5} h={28} />
      {/* 하단 2칸 (냉동 나란히) */}
      <Section x={7}  y={99} w={45} h={52} comp={c1} onClick={c1 ? () => onSectionClick?.(c1.id) : undefined} />
      <Handle x={43} y={117} w={5} h={18} />
      <Section x={56} y={99} w={47} h={52} comp={c2} onClick={c2 ? () => onSectionClick?.(c2.id) : undefined} />
      <Handle x={95} y={117} w={5} h={18} />
    </Portrait>
  )
}

/* ── Main export ── */
export default function StorageIllustration({ layoutPreset, bodyColor, compartments, onSectionClick }: Props) {
  const props = { bodyColor, compartments, onSectionClick }
  switch (layoutPreset) {
    case 'fridge_1door':   return <Fridge1Door  {...props} />
    case 'fridge_3door':   return <Fridge3Door  {...props} />
    case 'fridge_3door_b': return <Fridge3DoorB {...props} />
    case 'fridge_4door':   return <Fridge4Door  {...props} />
    case 'kimchi_stand':   return <KimchiStand  {...props} />
    case 'kimchi_lid':     return <KimchiLid    {...props} />
    case 'freezer':        return <Freezer      {...props} />
    case 'pantry':         return <Pantry       {...props} />
    default:               return <Fridge2Door  {...props} />
  }
}
