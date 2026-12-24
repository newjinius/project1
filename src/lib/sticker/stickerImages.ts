// 스티커 전용 일러스트 에셋 매핑.
// iconKey → 투명 배경 이미지 경로. 추후 제작된 이미지(PNG/SVG)를 /public/stickers/ 에 넣고
// 여기 매핑만 채우면 전역(생성·선택·타임라인·모아보기·검색·기억뽑기)에 반영된다.
// 비어 있거나 로드 실패 시 StickerImage가 기존 라인 아이콘으로 폴백하므로 사용자 데이터(iconKey)는 그대로 유지된다.
export const STICKER_IMAGE_MAP: Record<string, string> = {
  // 예시) heart: '/stickers/heart.png',
}

export function getStickerImagePath(iconKey: string): string | undefined {
  return STICKER_IMAGE_MAP[iconKey]
}
