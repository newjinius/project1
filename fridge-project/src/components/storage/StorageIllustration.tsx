import { useState } from 'react'
import type { CompartmentMode } from '../../db/types'
import layouts from '../../data/felt/storage-layouts.json'
import { FELT_BASE } from '../../lib/feltAssets'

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

const TEXT_MAIN = '#514439'
const TEXT_SUB = '#786B5C'

// ── 펠트 에셋 경로 ──
const sources = layouts.sources
const BODY_HEXES = new Set(layouts.bodyColors)
function normHex(color: string): string {
  const h = color.replace('#', '').toUpperCase()
  return BODY_HEXES.has(h) ? h : 'A7BDA0'
}
const bodySrc = (color: string, kind: 'body' | 'pantry' | 'horizontal' = 'body') =>
  `${FELT_BASE}/${sources[kind].replace('{BODY_HEX}', normHex(color))}`
const doorSrc = (mode: CompartmentMode) => `${FELT_BASE}/${sources.door.replace('{mode}', mode)}`
const handleSrc = `${FELT_BASE}/${sources.handle}`
const shelfSrc = `${FELT_BASE}/${sources.shelf}`
const lidSrc = `${FELT_BASE}/${sources.lid}`

type Rect = [number, number, number, number]
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRESETS = layouts.presets as any

/** 도어: 이미지(몸통색 무관, mode별) + 투명 클릭 hitbox + 동적 텍스트(개수/이름/임박). 이미지는 pointer-events none.
 *  openMode=true(팬트리): 닫힌 도어 이미지 대신 열린 내부(실온색 얇은 배경)만 — 개방형 수납장. */
function Section({ x, y, w, h, comp, onClick, openMode }: {
  x: number; y: number; w: number; h: number
  comp: CompartmentInfo | undefined
  onClick?: () => void
  openMode?: boolean
}) {
  const [pressed, setPressed] = useState(false)
  const [hovered, setHovered] = useState(false)
  const mode = comp?.mode ?? 'fridge'
  const cx = x + w / 2
  const cy = y + h / 2 - (comp && comp.stockCount > 0 ? 5 : 0)

  function handleClick() {
    if (!onClick) return
    setPressed(true)
    setTimeout(() => { setPressed(false); onClick() }, 160)
  }

  return (
    <g
      onClick={handleClick}
      onMouseEnter={onClick ? () => setHovered(true) : undefined}
      onMouseLeave={onClick ? () => { setHovered(false); setPressed(false) } : undefined}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      {openMode ? (
        <rect
          x={x} y={y} width={w} height={h} rx={3}
          fill="rgba(237,216,168,0.35)"
          style={{ pointerEvents: 'none', transition: 'opacity 0.12s', opacity: pressed ? 0.6 : hovered ? 0.8 : 1 }}
        />
      ) : (
        <image
          href={doorSrc(mode)}
          x={x} y={y} width={w} height={h}
          preserveAspectRatio="none"
          style={{ pointerEvents: 'none', transition: 'opacity 0.12s', opacity: pressed ? 0.82 : hovered ? 0.94 : 1 }}
        />
      )}
      {/* 클릭 hitbox (투명) */}
      <rect x={x} y={y} width={w} height={h} fill="transparent" />
      {comp && comp.stockCount > 0 && (
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle"
          fontSize="13" fontWeight="700" fill={TEXT_MAIN} fontFamily="-apple-system,sans-serif"
          style={{ pointerEvents: 'none' }}>
          {comp.stockCount}
        </text>
      )}
      {comp && (
        <text x={cx} y={y + h - 11} textAnchor="middle" dominantBaseline="middle"
          fontSize="9" fill={TEXT_SUB} fontFamily="-apple-system,sans-serif"
          style={{ pointerEvents: 'none' }}>
          {comp.name}
        </text>
      )}
      {comp && comp.urgentCount > 0 && (
        <g style={{ pointerEvents: 'none' }}>
          <circle cx={x + 9} cy={y + 10} r="8" fill="#DDB4A0" />
          <text x={x + 9} y={y + 10} textAnchor="middle" dominantBaseline="middle"
            fontSize="8" fontWeight="700" fill={TEXT_MAIN} fontFamily="-apple-system,sans-serif">
            {comp.urgentCount}
          </text>
        </g>
      )}
    </g>
  )
}

function Handle({ rect }: { rect: Rect }) {
  const [x, y, w, h] = rect
  return <image href={handleSrc} x={x} y={y} width={w} height={h} preserveAspectRatio="none" style={{ pointerEvents: 'none' }} />
}

/** 세로형 몸통 이미지 래퍼 */
function Portrait({ bodyColor, children }: { bodyColor: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 110 162" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <ellipse cx="55" cy="160" rx="48" ry="4" fill="rgba(0,0,0,0.08)" />
      <image href={bodySrc(bodyColor, 'body')} x="0" y="0" width="110" height="162" preserveAspectRatio="none" style={{ pointerEvents: 'none' }} />
      {children}
    </svg>
  )
}

function StandardPreset({ preset, bodyColor, compartments, onSectionClick }: {
  preset: string
} & Omit<Props, 'layoutPreset' | 'size'>) {
  const def = PRESETS[preset]
  return (
    <Portrait bodyColor={bodyColor}>
      {def.doors.map((d: Rect, i: number) => {
        const c = compartments[i]
        return <Section key={i} x={d[0]} y={d[1]} w={d[2]} h={d[3]} comp={c} onClick={c ? () => onSectionClick?.(c.id) : undefined} />
      })}
      {def.handles.map((hd: Rect, i: number) => <Handle key={`h${i}`} rect={hd} />)}
    </Portrait>
  )
}

function Freezer({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const def = PRESETS.freezer
  const c0 = compartments[0]
  return (
    <Portrait bodyColor={bodyColor}>
      <Section x={def.doors[0][0]} y={def.doors[0][1]} w={def.doors[0][2]} h={def.doors[0][3]} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
      {(!c0 || c0.stockCount === 0) && (
        <text x="55" y="74" textAnchor="middle" dominantBaseline="middle" fontSize="30" style={{ pointerEvents: 'none' }}>❄️</text>
      )}
      {def.handles.map((hd: Rect, i: number) => <Handle key={`h${i}`} rect={hd} />)}
    </Portrait>
  )
}

function Pantry({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const p = PRESETS.pantry
  const count = Math.max(p.min, Math.min(compartments.length || 1, p.max))
  const sH = Math.floor((p.totalHeight - p.shelfThickness * (count - 1)) / count)

  return (
    <svg viewBox="0 0 110 162" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <ellipse cx="55" cy="160" rx="48" ry="4" fill="rgba(0,0,0,0.08)" />
      <image href={bodySrc(bodyColor, 'pantry')} x="0" y="0" width="110" height="162" preserveAspectRatio="none" style={{ pointerEvents: 'none' }} />
      {/* 개방형: 닫힌 도어 없이 열린 칸(실온색) + 재료수/이름 */}
      {Array.from({ length: count }, (_, i) => {
        const comp = compartments[i]
        const y = p.top + i * (sH + p.shelfThickness)
        return <Section key={i} openMode x={p.sectionX} y={y} w={p.sectionWidth} h={sH} comp={comp} onClick={comp ? () => onSectionClick?.(comp.id) : undefined} />
      })}
      {Array.from({ length: count - 1 }, (_, i) => (
        <image key={`s${i}`} href={shelfSrc}
          x={p.shelfX} y={p.top + (i + 1) * sH + i * p.shelfThickness} width={p.shelfWidth} height={p.shelfThickness}
          preserveAspectRatio="none" style={{ pointerEvents: 'none' }} />
      ))}
      {/* 개방형 프레임 오버레이(선반장 테두리) */}
      <image href={`${FELT_BASE}/storages/pantry-shell.png`} x="0" y="0" width="110" height="162" preserveAspectRatio="none" style={{ pointerEvents: 'none' }} />
    </svg>
  )
}

function KimchiLid({ bodyColor, compartments, onSectionClick }: Omit<Props, 'layoutPreset' | 'size'>) {
  const def = PRESETS.kimchi_lid
  const c0 = compartments[0]
  const [bx, by, bw, bh] = def.body
  const [lx, ly, lw, lh] = def.lid
  const [hx, hy, hw, hh] = def.handles[0]
  return (
    <svg viewBox="0 0 160 112" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">
      <ellipse cx="80" cy="110" rx="70" ry="4" fill="rgba(0,0,0,0.08)" />
      <image href={bodySrc(bodyColor, 'horizontal')} x={bx} y={by} width={bw} height={bh} preserveAspectRatio="none" style={{ pointerEvents: 'none' }} />
      <image href={lidSrc} x={lx} y={ly} width={lw} height={lh} preserveAspectRatio="none" style={{ pointerEvents: 'none' }} />
      {/* 뚜껑 손잡이: 수직 핸들 이미지를 중앙 회전 배치 */}
      <image href={handleSrc} x={hx} y={hy} width={hw} height={hh} preserveAspectRatio="none" transform={`rotate(90 ${hx + hw / 2} ${hy + hh / 2})`} style={{ pointerEvents: 'none' }} />
      <Section x={def.doors[0][0]} y={def.doors[0][1]} w={def.doors[0][2]} h={def.doors[0][3]} comp={c0} onClick={c0 ? () => onSectionClick?.(c0.id) : undefined} />
    </svg>
  )
}

/* ── Main export ── */
export default function StorageIllustration({ layoutPreset, bodyColor, compartments, onSectionClick }: Props) {
  const props = { bodyColor, compartments, onSectionClick }
  switch (layoutPreset) {
    case 'freezer':      return <Freezer {...props} />
    case 'pantry':       return <Pantry {...props} />
    case 'kimchi_lid':   return <KimchiLid {...props} />
    case 'fridge_1door':
    case 'fridge_3door':
    case 'fridge_3door_b':
    case 'fridge_4door':
    case 'kimchi_stand':
    case 'fridge_2door':
      return <StandardPreset preset={layoutPreset} {...props} />
    default:
      return <StandardPreset preset="fridge_2door" {...props} />
  }
}
