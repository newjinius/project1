// Paper Cut 유리병 레이어 기하 (back/front 512×620, lid 460×250).
export const JAR_W = 512
export const JAR_H = 620
export const JAR_RATIO = JAR_W / JAR_H

// 뚜껑: 병 캔버스 너비의 약 71% (README)
export const LID_WIDTH_PCT = 71

// 메모가 쌓이는 내부 영역(병 몸통 안쪽, % 기준). 이 박스로 clip해 밖으로 삐져나오지 않게 함.
export const MEMO_REGION = { left: 11, right: 11, top: 34, bottom: 7 } // %

// 메모 1장 너비(내부 영역 대비 %) 및 배치 슬롯(아래→위로 채움, bottom/left %)
export const MEMO_ITEM_WIDTH = 42 // % of region width
export interface MemoSlot { left: number; bottom: number; rot: number }
export const MEMO_SLOTS: MemoSlot[] = [
  { left: 16, bottom: 1, rot: -8 },
  { left: 46, bottom: 0, rot: 7 },
  { left: 30, bottom: 15, rot: -4 },
  { left: 54, bottom: 18, rot: 9 },
  { left: 10, bottom: 20, rot: 4 },
  { left: 40, bottom: 33, rot: -6 },
  { left: 22, bottom: 44, rot: 5 },
  { left: 50, bottom: 47, rot: -3 },
]
export const MAX_JAR_MEMOS = MEMO_SLOTS.length
