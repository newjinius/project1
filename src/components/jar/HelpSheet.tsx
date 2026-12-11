'use client'

import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { X, PencilLine, Sticker, Package, Sparkles } from 'lucide-react'

interface Props {
  onClose: () => void
}

const STEPS = [
  { icon: PencilLine, title: '가볍게 기록해요', desc: '떠오르는 순간을 채팅하듯 짧게 남겨요.' },
  { icon: Sticker, title: '스티커를 붙여요', desc: '간직하고 싶은 기록에 나만의 스티커를 붙여요.' },
  { icon: Package, title: '기억병에 담겨요', desc: '스티커를 붙이면 그 기록이 유리병 속 메모가 돼요.' },
  { icon: Sparkles, title: '다시 꺼내봐요', desc: '시간이 지나 랜덤으로, 또는 스티커별로 기억을 꺼내봐요.' },
]

export default function HelpSheet({ onClose }: Props) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  return (
    <>
      <motion.div
        className="fixed inset-0 z-50 bg-ink-brown/30 backdrop-blur-[2px]"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <div className="fixed inset-x-0 bottom-0 z-50" style={{ paddingBottom: 'calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))' }}>
        <motion.div
          className="max-w-lg mx-auto w-full bg-soft-white rounded-t-3xl border-t border-paper-edge shadow-xl overflow-hidden"
          initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 300, damping: 32 }}
          onClick={e => e.stopPropagation()}
        >
          <div className="flex justify-center pt-3 pb-1">
            <div className="w-8 h-1 rounded-full bg-paper-dark" />
          </div>
          <div className="flex items-center justify-between px-5 py-2">
            <h3 className="text-sm font-semibold text-ink-brown">스티커와 기억병</h3>
            <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-paper-edge/60 text-muted-brown transition-colors" aria-label="닫기">
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>

          <div className="px-5 pb-6 pt-2 flex flex-col gap-3">
            {STEPS.map((s, i) => {
              const Icon = s.icon
              return (
                <div key={i} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-paper-cream flex items-center justify-center shrink-0 mt-0.5">
                    <Icon size={17} className="text-warm-taupe" strokeWidth={1.5} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-ink-brown">{s.title}</p>
                    <p className="text-xs text-muted-brown leading-relaxed mt-0.5">{s.desc}</p>
                  </div>
                </div>
              )
            })}
            <p className="text-[11px] text-muted-brown/60 text-center mt-2 leading-relaxed">
              스티커를 떼도 원본 기록은 사라지지 않아요.<br />기억병은 간직하고 싶은 순간만 모아두는 공간이에요.
            </p>
          </div>
        </motion.div>
      </div>
    </>
  )
}
