'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { UserX, AlertTriangle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { deleteAccount } from '@/app/(main)/settings/actions'

export default function DeleteAccountButton() {
  const [open, setOpen] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()

  const confirm = () => {
    setErr(null)
    start(async () => {
      const r = await deleteAccount()
      if (r && 'error' in r) { setErr(r.error ?? '탈퇴에 실패했어요. 잠시 후 다시 시도해주세요.'); return }
      await createClient().auth.signOut()
      router.push('/login')
    })
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="w-full flex items-center gap-3 px-4 py-3.5 text-sm text-red-500/90 hover:bg-red-50/60 transition-colors rounded-2xl"
      >
        <UserX size={16} strokeWidth={1.5} />
        회원 탈퇴
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-[80] bg-ink-brown/40 backdrop-blur-[2px]"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => !pending && setOpen(false)}
            />
            <div className="fixed inset-0 z-[80] flex items-center justify-center px-6 pointer-events-none">
              <motion.div
                className="pointer-events-auto max-w-xs w-full bg-soft-white rounded-3xl p-6 shadow-2xl"
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              >
                <div className="w-11 h-11 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
                  <AlertTriangle size={20} className="text-red-500" strokeWidth={1.5} />
                </div>
                <h3 className="text-sm font-semibold text-ink-brown text-center">정말 탈퇴할까요?</h3>
                <p className="text-xs text-muted-brown leading-relaxed text-center mt-2">
                  모든 기록과 스티커, 기억병에 담은 순간, 첨부한 사진이 영구적으로 삭제돼요.
                  <br />이 작업은 되돌릴 수 없어요.
                </p>
                {err && (
                  <p className="text-xs text-red-500 text-center mt-3">{err}</p>
                )}
                <div className="flex gap-2 mt-5">
                  <button
                    onClick={() => setOpen(false)}
                    disabled={pending}
                    className="flex-1 py-2.5 text-sm font-medium text-ink-brown bg-paper-edge/60 rounded-2xl hover:bg-paper-edge transition-colors disabled:opacity-50"
                  >
                    취소
                  </button>
                  <button
                    onClick={confirm}
                    disabled={pending}
                    className="flex-1 py-2.5 text-sm font-medium text-soft-white bg-red-500 rounded-2xl hover:bg-red-600 transition-colors disabled:opacity-50"
                  >
                    {pending ? '탈퇴 중…' : '탈퇴하기'}
                  </button>
                </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
