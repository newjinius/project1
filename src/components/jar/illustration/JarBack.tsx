import { JAR_BODY_PATH } from './jarGeometry'

// 유리병 뒷면(반투명 몸통 채움). 추후 에셋으로 교체 가능.
export default function JarBack() {
  return <path d={JAR_BODY_PATH} fill="#EDE7DC" opacity="0.6" />
}
