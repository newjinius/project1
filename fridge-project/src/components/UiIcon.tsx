import { FELT_BASE } from '../lib/feltAssets'

/**
 * 기능형 UI 아이콘(브라운 라인). felt-pack ui/*.svg 사용.
 * name = svg 파일명(확장자 제외). 제공되지 않은 아이콘은 기존 텍스트/이모지 유지.
 */
export type UiIconName =
  | 'back' | 'plus' | 'edit' | 'search' | 'filter' | 'settings' | 'palette'
  | 'more-horizontal' | 'more-vertical' | 'close' | 'check' | 'consume' | 'discard'
  | 'remove' | 'favorite' | 'warning' | 'snowflake' | 'substitute' | 'cooking'
  | 'chevron-down' | 'chevron-right' | 'grip' | 'arrow-left-right'

export default function UiIcon({ name, size = 22, className, style }: {
  name: UiIconName
  size?: number
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <img
      src={`${FELT_BASE}/ui/${name}.svg`}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={className}
      style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style }}
    />
  )
}
