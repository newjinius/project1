import StickerImage from './StickerImage'
import { hasStickerImage } from '@/lib/sticker/stickerImages'

interface Props {
  color: string
  iconKey: string
  size?: number
}

// 스티커 엠블럼.
// - Paper Cut 이미지 스티커: 원형 배경 없이 PNG 그대로(손으로 오린 종이 느낌).
// - 이미지 없는 레거시 키: 컬러 디스크 + 라인 아이콘(폴백).
export default function StickerBadge({ color, iconKey, size = 36 }: Props) {
  if (hasStickerImage(iconKey)) {
    return <StickerImage iconKey={iconKey} size={size} className="shrink-0" />
  }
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
