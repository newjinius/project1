import { useState } from 'react'
import { ingredientImage, iconSrc, parseFeltValue } from '../lib/feltAssets'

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
  // 우선순위: 수동 펠트(felt:iconId) > 재료/카테고리 자동 매핑 > 이모지 폴백
  const manualId = parseFeltValue(emoji)
  const src = manualId ? iconSrc(manualId) : ingredientImage(ingredientId, categoryId)
  // 순수 이모지 폴백 표시용(felt: 값이면 이모지 안 보여줌)
  const emojiFallback = manualId ? '📦' : emoji

  if (!src || failed) {
    return (
      <span className={className} style={{ fontSize: Math.round(size * 0.9), lineHeight: 1 }} aria-hidden="true">
        {emojiFallback}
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
