'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import {
  X, Play, Pause, RotateCcw, SkipForward,
  Sun, Heart, Trophy, PencilLine,
} from 'lucide-react'

interface Props {
  onClose: () => void
}

const SCENE_MS = 3600

// §13 스토리보드 — 실제 사용자 데이터와 분리된 예시만 사용
const SCENES = [
  { title: '가볍게 일상 기록하기', caption: '떠오른 생각도, 오늘 있었던 일도. 한 줄이면 충분해요.' },
  { title: '간직하고 싶은 순간 발견하기', caption: '다시 보고 싶은 순간이 있나요?' },
  { title: '나만의 스티커 만들기', caption: '아이콘과 색을 골라 나만의 스티커를 만들어 보세요.' },
  { title: '기록에 스티커 붙이기', caption: '간직하고 싶은 순간에만 스티커를 붙여요.' },
  { title: '간직함에 모으기', caption: '소중한 순간들이 간직함에 차곡차곡 모여요.' },
  { title: '스티커별 모아보기', caption: '언제든 원하는 스티커별로 순간을 모아볼 수 있어요.' },
  { title: '한 조각 다시 꺼내보기', caption: '잊고 있던 어느 날의 순간을 다시 만나보세요.' },
]

const EASE = [0.22, 1, 0.36, 1] as const

function MemoCard({ color = '#FFFDFA', children }: { color?: string; children?: React.ReactNode }) {
  return (
    <div
      className="rounded-xl px-3 py-2 shadow-sm border border-paper-edge/60 text-[10px] text-ink-brown/80 leading-snug"
      style={{ backgroundColor: color }}
    >
      {children}
    </div>
  )
}

// 씬별 미니 일러스트 (예시 데이터)
function Stage({ index }: { index: number }) {
  switch (index) {
    case 0: // 기록
      return (
        <div className="flex flex-col gap-2 w-48">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
            <MemoCard>09:12 · 아침 공기가 좋았다</MemoCard>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.9, duration: 0.5, ease: EASE }}>
            <MemoCard>12:40 · 점심 메뉴 고민 중</MemoCard>
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.7 }}
            className="flex items-center gap-1.5 mt-1 rounded-full bg-soft-white border border-paper-edge px-2.5 py-1.5"
          >
            <PencilLine size={11} className="text-muted-brown" strokeWidth={1.5} />
            <span className="text-[9px] text-muted-brown/70">한 줄 기록하기…</span>
          </motion.div>
        </div>
      )
    case 1: // 발견
      return (
        <div className="relative w-48">
          <motion.div animate={{ scale: [1, 1.04, 1] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}>
            <MemoCard>15:30 · 오랜만에 친구와 긴 통화. 마음이 따뜻해졌다.</MemoCard>
          </motion.div>
          <motion.span
            className="absolute -right-1.5 -bottom-1.5 w-6 h-6 rounded-full bg-warm-taupe flex items-center justify-center shadow"
            animate={{ scale: [1, 1.18, 1] }}
            transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Heart size={12} className="text-soft-white" strokeWidth={2} />
          </motion.span>
        </div>
      )
    case 2: // 스티커 만들기
      return (
        <div className="flex flex-col items-center gap-2">
          <motion.span
            className="w-14 h-14 rounded-full flex items-center justify-center shadow"
            initial={{ backgroundColor: '#E7E5E0', scale: 0.8 }}
            animate={{ backgroundColor: '#F6E7BD', scale: 1 }}
            transition={{ duration: 0.7, ease: EASE }}
          >
            <Sun size={24} className="text-[#C9A227]" strokeWidth={1.75} />
          </motion.span>
          <motion.div
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}
            className="text-[11px] font-medium text-ink-brown"
          >
            행복했던 순간
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}
            className="flex gap-1.5"
          >
            {['#F6E7BD', '#F1D5CF', '#DCE7F3', '#DFE9D5'].map((c, i) => (
              <span key={c} className="w-4 h-4 rounded-full border border-paper-edge" style={{ backgroundColor: c, outline: i === 0 ? '2px solid #8D7962' : 'none', outlineOffset: 1 }} />
            ))}
          </motion.div>
        </div>
      )
    case 3: // 붙이기
      return (
        <div className="relative w-48 pt-6">
          <motion.div
            initial={{ backgroundColor: '#FFFDFA' }}
            animate={{ backgroundColor: '#F1D5CF' }}
            transition={{ delay: 0.9, duration: 0.6 }}
            className="rounded-xl px-3 py-2 shadow-sm border border-paper-edge/60 text-[10px] text-ink-brown/80 leading-snug"
          >
            남편이 깜짝 꽃다발을 사왔다
            <motion.span
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }}
              className="inline-flex items-center gap-1 mt-1.5 rounded-full px-1.5 py-0.5 bg-[#F1D5CF]"
            >
              <Heart size={9} className="text-[#C76B6B]" strokeWidth={2} />
              <span className="text-[8px]">따뜻한 마음</span>
            </motion.span>
          </motion.div>
          <motion.span
            className="absolute left-1/2 top-0 w-7 h-7 rounded-full bg-[#F1D5CF] flex items-center justify-center shadow"
            initial={{ x: 60, y: -20, opacity: 0, rotate: -20 }}
            animate={{ x: -14, y: 10, opacity: [0, 1, 1, 0], rotate: 0 }}
            transition={{ delay: 0.2, duration: 0.9, ease: EASE }}
          >
            <Heart size={13} className="text-[#C76B6B]" strokeWidth={2} />
          </motion.span>
        </div>
      )
    case 4: // 모으기
      return <JarMini falling />
    case 5: // 모아보기
      return (
        <div className="grid grid-cols-2 gap-2 w-52">
          {[
            { icon: Heart, c: '#F1D5CF', n: '따뜻한 마음', k: 4 },
            { icon: Sun, c: '#F6E7BD', n: '행복했던 순간', k: 7 },
            { icon: Trophy, c: '#DFE9D5', n: '기특했던 나', k: 2 },
          ].map((s, i) => {
            const Icon = s.icon
            return (
              <motion.div
                key={s.n}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.25, duration: 0.45, ease: EASE }}
                className="flex items-center gap-2 p-2 rounded-xl border border-paper-edge bg-soft-white"
              >
                <span className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: s.c }}>
                  <Icon size={13} className="text-ink-brown/70" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[9px] text-ink-brown font-medium truncate">{s.n}</span>
                  <span className="block text-[8px] text-muted-brown">{s.k}개</span>
                </span>
              </motion.div>
            )
          })}
        </div>
      )
    case 6: // 꺼내보기
      return <JarMini drawing />
    default:
      return null
  }
}

// 미니 유리병 (모으기/꺼내보기 공용)
function JarMini({ falling, drawing }: { falling?: boolean; drawing?: boolean }) {
  return (
    <div className="relative w-28 h-32">
      {/* 떨어지는/나오는 메모 */}
      {falling && (
        <motion.span
          className="absolute left-1/2 -ml-3 w-6 h-4 rounded-sm bg-[#DCE7F3] shadow"
          initial={{ top: -6, opacity: 0, rotate: -8 }}
          animate={{ top: 78, opacity: [0, 1, 1, 0.9], rotate: 6, scaleY: [1, 1, 0.5] }}
          transition={{ duration: 1.1, ease: EASE, repeat: Infinity, repeatDelay: 0.6 }}
        />
      )}
      {drawing && (
        <motion.span
          className="absolute left-1/2 -ml-4 w-8 h-5 rounded-sm bg-[#F1D5CF] shadow flex items-center justify-center text-[7px] text-ink-brown/70"
          initial={{ top: 70, opacity: 0, scaleY: 0.5 }}
          animate={{ top: -10, opacity: [0, 1, 1], scaleY: [0.5, 1, 1] }}
          transition={{ duration: 1.1, ease: EASE, repeat: Infinity, repeatDelay: 0.8 }}
        >
          어느 날
        </motion.span>
      )}
      <motion.svg
        width="112" height="128" viewBox="0 0 140 160" className="absolute inset-0"
        animate={drawing ? { rotate: [0, -4, 4, -2, 0] } : {}}
        transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 0.9, ease: 'easeInOut' }}
        style={{ transformOrigin: '50% 90%' }}
      >
        <path d="M28 60 Q26 68 26 80 L26 128 Q26 140 38 142 L102 142 Q114 142 114 128 L114 80 Q114 68 112 60 Z" fill="#EDE7DC" opacity="0.6" />
        <rect x="34" y="118" width="34" height="20" rx="3" fill="#F6E7BD" opacity="0.9" transform="rotate(-6 51 128)" />
        <rect x="70" y="116" width="30" height="20" rx="3" fill="#F1D5CF" opacity="0.9" transform="rotate(5 85 126)" />
        <rect x="46" y="100" width="28" height="18" rx="3" fill="#DCE7F3" opacity="0.9" transform="rotate(-4 60 109)" />
        <path d="M28 60 Q26 68 26 80 L26 128 Q26 140 38 142 L102 142 Q114 142 114 128 L114 80 Q114 68 112 60 Z" fill="#F7F3EC" opacity="0.28" stroke="#C8BBAA" strokeWidth="1.5" />
        <rect x="44" y="46" width="52" height="16" rx="4" fill="#EDE7DC" stroke="#C8BBAA" strokeWidth="1.5" />
        <rect x="40" y="36" width="60" height="12" rx="5" fill="#C8BBAA" />
      </motion.svg>
    </div>
  )
}

export default function StickerTutorial({ onClose }: Props) {
  const reduceMotion = useReducedMotion()
  const [scene, setScene] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [ended, setEnded] = useState(false)

  // Esc 닫기
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  // 자동 재생 타이머 (언마운트/일시정지 시 정리 §13)
  useEffect(() => {
    if (reduceMotion || !playing || ended) return
    const t = window.setTimeout(() => {
      setScene(s => {
        if (s >= SCENES.length - 1) { setPlaying(false); setEnded(true); return s }
        return s + 1
      })
    }, SCENE_MS)
    return () => window.clearTimeout(t)
  }, [scene, playing, ended, reduceMotion])

  const replay = () => { setScene(0); setEnded(false); setPlaying(true) }

  const header = (
    <div className="flex items-center justify-between px-5 py-3 border-b border-paper-edge/60">
      <h3 className="text-sm font-semibold text-ink-brown">스티커와 간직함</h3>
      <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-paper-edge/60 text-muted-brown transition-colors" aria-label="닫기">
        <X size={16} strokeWidth={1.5} />
      </button>
    </div>
  )

  // 모션 감소 — 정적 단계별 가이드 (§13)
  if (reduceMotion) {
    return (
      <Shell onClose={onClose}>
        {header}
        <div className="px-5 py-4 flex flex-col gap-3 max-h-[60vh] overflow-y-auto">
          {SCENES.map((s, i) => (
            <div key={i} className="flex gap-3">
              <span className="w-6 h-6 rounded-full bg-paper-cream text-[11px] font-semibold text-warm-taupe flex items-center justify-center shrink-0">{i + 1}</span>
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-ink-brown">{s.title}</p>
                <p className="text-xs text-muted-brown leading-relaxed mt-0.5">{s.caption}</p>
              </div>
            </div>
          ))}
        </div>
      </Shell>
    )
  }

  return (
    <Shell onClose={onClose}>
      {header}

      {/* 진행 상태 */}
      <div className="flex gap-1 px-5 pt-3">
        {SCENES.map((_, i) => (
          <div key={i} className="flex-1 h-1 rounded-full bg-paper-edge overflow-hidden">
            <motion.div
              className="h-full bg-warm-taupe"
              initial={false}
              animate={{ width: i < scene ? '100%' : i === scene ? (playing ? '100%' : '40%') : '0%' }}
              transition={{ duration: i === scene && playing ? SCENE_MS / 1000 : 0.25, ease: 'linear' }}
            />
          </div>
        ))}
      </div>

      {/* 스테이지 */}
      <div className="px-5 py-4">
        <div className="h-44 rounded-2xl bg-paper-cream/70 border border-paper-edge/50 flex items-center justify-center overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={scene}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="flex items-center justify-center"
            >
              <Stage index={scene} />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* 캡션 */}
        <AnimatePresence mode="wait">
          <motion.div
            key={scene}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="text-center mt-3 min-h-[40px]"
          >
            <p className="text-[11px] font-semibold text-warm-taupe">{SCENES[scene].title}</p>
            <p className="text-[13px] text-ink-brown mt-0.5 leading-snug">{SCENES[scene].caption}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* 컨트롤 */}
      <div className="flex items-center justify-center gap-2 px-5 pb-5">
        {ended ? (
          <button onClick={replay} className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-warm-taupe text-soft-white rounded-xl hover:bg-ink-brown transition-colors">
            <RotateCcw size={13} strokeWidth={1.75} />
            다시 보기
          </button>
        ) : (
          <button onClick={() => setPlaying(p => !p)} className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-ink-brown bg-paper-edge/60 rounded-xl hover:bg-paper-edge transition-colors">
            {playing ? <Pause size={13} strokeWidth={2} /> : <Play size={13} strokeWidth={2} />}
            {playing ? '일시정지' : '재생'}
          </button>
        )}
        <button onClick={onClose} className="flex items-center gap-1.5 px-4 py-2 text-xs text-muted-brown rounded-xl hover:bg-paper-edge/40 transition-colors">
          <SkipForward size={13} strokeWidth={1.75} />
          건너뛰기
        </button>
      </div>
    </Shell>
  )
}

// 바텀시트 컨테이너
function Shell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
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
          {children}
        </motion.div>
      </div>
    </>
  )
}
