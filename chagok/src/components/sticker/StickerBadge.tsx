import StickerImage from './StickerImage'

interface Props {
  color: string
  iconKey: string
  size?: number
}

// 스티커 전용 엠블럼 — 컬러 디스크 + 흰 아이콘 + 상단 광택.
// 기능용 라인 아이콘과 시각적으로 구분되는 "모아두는 스티커" 느낌.
export default function StickerBadge({ color, iconKey, size = 36 }: Props) {
  return (
    <span
      className="relative inline-flex items-center justify-center rounded-full shrink-0"
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        boxShadow: 'inset 0 -2px 4px rgba(0,0,0,0.10), 0 1px 2px rgba(89,76,64,0.12)',
      }}
    >
      {/* 광택 하이라이트 */}
      <span
        className="absolute rounded-full pointer-events-none"
        style={{
          top: '12%', left: '20%', width: '46%', height: '30%',
          background: 'rgba(255,255,255,0.55)', filter: 'blur(1px)',
        }}
      />
      <StickerImage iconKey={iconKey} size={Math.round(size * 0.52)} className="relative text-white" />
    </span>
  )
}
