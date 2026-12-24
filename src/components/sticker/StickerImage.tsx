'use client'

import { useState } from 'react'
import StickerIcon from './StickerIcon'
import { getStickerImagePath } from '@/lib/sticker/stickerImages'

interface Props {
  iconKey: string
  size?: number
  className?: string
}

// 공통 스티커 이미지 컴포넌트.
// - 전용 일러스트 에셋이 매핑돼 있으면 이미지를, 없거나 로드 실패하면 라인 아이콘으로 폴백.
// - 원형/배경을 강제하지 않는다(배경·메모지색은 호출부가 결정 → 아이콘색과 분리).
export default function StickerImage({ iconKey, size = 20, className }: Props) {
  const path = getStickerImagePath(iconKey)
  const [failed, setFailed] = useState(false)

  if (path && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={path}
        alt=""
        width={size}
        height={size}
        className={className}
        style={{ objectFit: 'contain' }}
        onError={() => setFailed(true)}
        draggable={false}
      />
    )
  }
  return <StickerIcon iconKey={iconKey} size={size} className={className} />
}
