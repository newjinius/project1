import { useState } from 'react'
import { ingredientImage } from '../lib/feltAssets'

/**
 * 재료 아이콘. 펠트 WebP(대표 아이콘) 우선, 없거나 로딩 실패 시 이모지(사용자 지정 포함) 폴백.
 * 기존 icon(이모지 문자열)·ingredientId·categoryId를 그대로 쓰므로 데이터 변경 없음.
 */
export default function IngredientIcon({
  ingredientId, categoryId, emoji, size = 20, className,
}: {
  ingredientId?: string | null
  categoryId?: string | null
  emoji: string
  size?: number
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const src = ingredientImage(ingredientId, categoryId)

  if (!src || failed) {
    return (
      <span className={className} style={{ fontSize: Math.round(size * 0.9), lineHeight: 1 }} aria-hidden="true">
        {emoji}
      </span>
    )
  }
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
      style={{ width: size, height: size, objectFit: 'contain', display: 'inline-block', verticalAlign: 'middle' }}
    />
  )
}
