import { motion } from 'framer-motion'
import { LID_WIDTH_PCT } from './jarGeometry'

// 코르크 뚜껑 레이어. 병 입구 위에 얹힘. 장식용이라 pointer-events: none.
// open=true면 살짝 들려 열리는 연출(기억병 진입/꺼내기).
export default function JarLid({ open = false, reduce = false }: { open?: boolean; reduce?: boolean }) {
  return (
    <motion.img
      src="/paper-cut/jar/lid.webp"
      alt=""
      draggable={false}
      loading="eager"
      decoding="async"
      className="absolute object-contain select-none pointer-events-none"
      style={{ width: `${LID_WIDTH_PCT}%`, left: '50%', top: '-3%', x: '-50%' }}
      initial={false}
      animate={reduce ? { y: 0, rotate: 0 } : { y: open ? '-32%' : '0%', rotate: open ? -8 : 0 }}
      transition={{ type: 'spring', stiffness: 240, damping: 18 }}
    />
  )
}
