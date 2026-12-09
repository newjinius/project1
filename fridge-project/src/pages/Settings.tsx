import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { exportData, downloadJSON, parseImportFile, applyImport, type ImportPreview } from '../utils/exportImport'
import { useAuth } from '../contexts/AuthContext'
import styles from './Settings.module.css'

export default function SettingsPage() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const settings = useLiveQuery(() => db.settings.get(1))

  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [applying, setApplying] = useState(false)
  const [toast, setToast] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(''), 2500)
  }

  async function handleExport() {
    try {
      const json = await exportData()
      downloadJSON(json)
      showToast('내보내기 완료!')
    } catch {
      showToast('내보내기 오류')
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const json = await file.text()
    const p = parseImportFile(json)
    setPreview(p)
    if (fileRef.current) fileRef.current.value = ''
  }

  async function handleApply() {
    if (!preview || preview.error) return
    if (!confirm('현재 모든 데이터가 파일 내용으로 덮어쓰기 됩니다.\n계속할까요?')) return
    setApplying(true)
    try {
      await applyImport(preview.json)
      setPreview(null)
      showToast('가져오기 완료!')
    } catch {
      showToast('가져오기 오류')
    } finally {
      setApplying(false)
    }
  }

  async function toggleAutoPriority() {
    if (!settings) return
    await db.settings.update(1, { autoPriorityEnabled: !settings.autoPriorityEnabled })
  }

  return (
    <div className={`page ${styles.page}`}>
      <header className="page-header">
        <button onClick={() => navigate(-1)} className={styles.backBtn} aria-label="뒤로">←</button>
        <h1 className={styles.pageTitle}>설정</h1>
      </header>

      <div className="page-content">

        {/* ── 홈 테마 ── */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>홈 테마</h2>
          {(
            [
              { key: 'wall',      label: '벽',   default: '#EDE7D5' },
              { key: 'floor',     label: '바닥',  default: '#C8955A' },
              { key: 'baseboard', label: '걸레받이', default: '#F7E480' },
            ] as const
          ).map(({ key, label, default: def }) => (
            <div key={key} className={styles.row}>
              <div className={styles.rowLabel}>{label}</div>
              <div className={styles.colorPickerWrap}>
                <input
                  type="color"
                  className={styles.colorInput}
                  value={settings?.homeColors?.[key] ?? def}
                  onChange={e => {
                    if (!settings) return
                    db.settings.update(1, {
                      homeColors: { ...settings.homeColors, [key]: e.target.value },
                    })
                  }}
                />
                <button
                  className={styles.colorReset}
                  onClick={() => {
                    if (!settings) return
                    const next = { ...settings.homeColors }
                    delete next[key]
                    db.settings.update(1, { homeColors: next })
                  }}
                  title="기본값으로 초기화"
                >↺</button>
              </div>
            </div>
          ))}
        </section>

        {/* ── 냉털 ── */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>냉털</h2>
          <label className={styles.row}>
            <div>
              <div className={styles.rowLabel}>기한 입력 재료 자동 승급</div>
              <div className={styles.rowDesc}>소비기한에 따라 소비우선등급 자동 올림 (수동 지정 우선)</div>
            </div>
            <div
              className={`${styles.toggle} ${settings?.autoPriorityEnabled ? styles.toggleOn : ''}`}
              role="switch"
              aria-checked={settings?.autoPriorityEnabled ?? true}
              tabIndex={0}
              onClick={toggleAutoPriority}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleAutoPriority() } }}
            >
              <div className={styles.toggleThumb} />
            </div>
          </label>
        </section>

        {/* ── 데이터 ── */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>데이터</h2>

          <button className={styles.actionBtn} onClick={handleExport}>
            <span className={styles.actionIcon}>📤</span>
            <div>
              <div className={styles.actionLabel}>내보내기</div>
              <div className={styles.actionDesc}>전체 데이터를 JSON 파일로 저장</div>
            </div>
          </button>

          <label className={styles.actionBtn} htmlFor="importFile">
            <span className={styles.actionIcon}>📥</span>
            <div>
              <div className={styles.actionLabel}>가져오기</div>
              <div className={styles.actionDesc}>JSON 파일에서 데이터 복원 (덮어쓰기)</div>
            </div>
          </label>
          <input
            ref={fileRef}
            id="importFile"
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className={styles.hiddenInput}
          />

          {preview && (
            <div className={`${styles.previewBox} ${preview.error ? styles.previewError : ''}`}>
              {preview.error ? (
                <>
                  <p className={styles.previewTitle}>⚠️ 가져오기 오류</p>
                  <p className={styles.previewDetail}>{preview.error}</p>
                </>
              ) : (
                <>
                  <p className={styles.previewTitle}>📋 파일 미리보기</p>
                  <p className={styles.previewDetail}>
                    저장고 {preview.storageCount}개 · 재고 {preview.stockCount}개
                    {preview.exportedAt && ` · ${new Date(preview.exportedAt).toLocaleDateString('ko-KR')} 내보낸 파일`}
                  </p>
                  <p className={styles.previewWarn}>⚠️ 현재 데이터가 모두 덮어쓰기 됩니다</p>
                  <div className={styles.previewActions}>
                    <button className={styles.applyBtn} onClick={handleApply} disabled={applying}>
                      {applying ? '가져오는 중…' : '가져오기 확인'}
                    </button>
                    <button className={styles.cancelBtn} onClick={() => setPreview(null)}>취소</button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* ── 계정 ── */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>계정</h2>
          {user ? (
            <>
              <div className={styles.infoRow}>
                <span className={styles.rowLabel}>로그인 계정</span>
                <span className={styles.infoVal}>{user.email ?? user.user_metadata?.name ?? '로그인됨'}</span>
              </div>
              <button className={`${styles.actionBtn} ${styles.actionBtnDestructive}`} onClick={signOut}>
                <span className={styles.actionIcon}>🚪</span>
                <div>
                  <div className={styles.actionLabel}>로그아웃</div>
                </div>
              </button>
            </>
          ) : (
            <button className={styles.actionBtn} onClick={() => navigate('/login')}>
              <span className={styles.actionIcon}>👤</span>
              <div>
                <div className={styles.actionLabel}>로그인</div>
                <div className={styles.actionDesc}>카카오 · Google로 시작, 기기 간 동기화</div>
              </div>
            </button>
          )}
        </section>

        {/* ── 앱 정보 ── */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>앱 정보</h2>
          <div className={styles.infoRow}>
            <span className={styles.rowLabel}>버전</span>
            <span className={styles.infoVal}>0.1.0 (Stage 1)</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.rowLabel}>저장 방식</span>
            <span className={styles.infoVal}>{user ? '클라우드 동기화' : '기기 로컬 (IndexedDB)'}</span>
          </div>
        </section>

      </div>

      {toast && (
        <div className={styles.toast} role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  )
}
