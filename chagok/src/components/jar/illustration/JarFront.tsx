import { JAR_BODY_PATH } from './jarGeometry'

// 유리병 앞면(유리 외곽 + 우측 음영 + 반사광 + 라벨). 추후 에셋으로 교체 가능.
export default function JarFront() {
  return (
    <g>
      <path d={JAR_BODY_PATH} fill="#F7F3EC" opacity="0.22" stroke="#AE9E89" strokeWidth="1.9" />
      <path d="M112 62 Q114 70 114 82 L114 128 Q114 140 102 142" stroke="#C8BBAA" strokeWidth="1" opacity="0.6" fill="none" />
      <path d="M32 72 Q31 92 31 114" stroke="white" strokeWidth="3.5" strokeLinecap="round" opacity="0.6" />
      <path d="M36 68 Q35 73 35 82" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      <rect x="49" y="88" width="42" height="22" rx="3" fill="#FFFDFA" opacity="0.55" />
      <line x1="54" y1="96" x2="86" y2="96" stroke="#C8BBAA" strokeWidth="1" />
      <line x1="54" y1="102" x2="82" y2="102" stroke="#C8BBAA" strokeWidth="1" />
    </g>
  )
}
