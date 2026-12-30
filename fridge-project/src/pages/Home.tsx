import { useRef, useState, useEffect, useLayoutEffect } from 'react'
import { FELT_BASE } from '../lib/feltAssets'

const windowImg = `${FELT_BASE}/backgrounds/window.png`
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { useStorages, useCompartments, useHydrated } from '../hooks/useStorages'
import { useStockLots } from '../hooks/useStockLots'
import StorageIllustration, { type CompartmentInfo } from '../components/storage/StorageIllustration'
import { BasketIllustration, type BasketItem } from '../components/basket/BasketIllustration'
import UiIcon from '../components/UiIcon'
import { useDragScroll } from '../hooks/useDragScroll'
import { useBasketEntries, useBasketLots } from '../hooks/useBasket'
import type { Storage, Compartment, StockLot } from '../db/types'
import styles from './Home.module.css'

const WALL_COLORS   = ['#F2EEE2','#F5F0E8','#EDE7D5','#E8D5C4','#D8E0D4','#D6DEE4','#E6D8D4','#E0D6C0','#E4E2D8','#D8D2C6']
const FLOOR_COLORS  = ['#E6D1B3','#E8D8BE','#DEC8A6','#D8C3A0','#D4C2A8','#C8B89C','#D0BE98','#C2AE88','#CAC0AC','#BFB49C']
const BASE_COLORS   = ['#D8CFB8','#E6DFCF','#D0C6AE','#C8BC9E','#CBB89A','#BBD0C0','#D4C4B4','#C4C0D0','#E0D0A8','#C8D8C8']

type ColorKey = 'wall' | 'floor' | 'baseboard'
const DEFAULTS: Record<ColorKey, string> = { wall: '#F2EEE2', floor: '#E6D1B3', baseboard: '#D8CFB8' }

export default function HomePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const homeColors = useLiveQuery(() => db.settings.get(1).then(s => s?.homeColors), [])
  const [themeOpen, setThemeOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const storages = useStorages()
  const hydrated = useHydrated()
  const allCompartments = useCompartments()
  const allLots = useStockLots()
  const totalActive = allLots.length
  const basketEntries = useBasketEntries()
  const basketLots = useBasketLots(basketEntries)
  const basketItems: BasketItem[] = basketLots.map(l => ({ id: l.id, icon: l.icon, ingredientId: l.ingredientId, categoryId: l.categoryId }))

  const appRef = useRef<HTMLDivElement>(null)
  const labelsInnerRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ active: boolean; startX: number; startY: number; scrollLeft: number; moved: boolean; axis: 'x' | 'y' | null }>(
    { active: false, startX: 0, startY: 0, scrollLeft: 0, moved: false, axis: null }
  )
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const themeSwatchesRef = useDragScroll<HTMLDivElement>()

  function updateScrollState() {
    const el = appRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 8)
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8)
    if (labelsInnerRef.current) {
      labelsInnerRef.current.style.transform = `translateX(-${el.scrollLeft}px)`
    }
  }

  // Reset scroll on every navigation to this page.
  // useLayoutEffect resets before paint; the scroll listener catches Chrome's
  // async scroll-restoration which fires after effects and overwrites the reset.
  useLayoutEffect(() => {
    const el = appRef.current
    if (!el) return
    // Block Chrome's async scroll-restore by making the div non-scrollable
    // for 300ms. Chrome cannot set scrollLeft on overflow:hidden elements.
    el.style.overflowX = 'hidden'
    el.scrollLeft = 0
    const timer = setTimeout(() => {
      el.style.overflowX = ''
      updateScrollState()
    }, 300)
    return () => clearTimeout(timer)
  }, [location.key])

  useEffect(() => {
    const id = setTimeout(updateScrollState, 100)
    return () => clearTimeout(id)
  }, [storages])

  // 주방 전체 영역(헤더/네비 제외)에서 pointer(마우스+터치) 가로 스와이프 → 저장고 이동.
  // 세로 우위 제스처는 네이티브 스크롤에 양보, 가로 우위만 저장고 가로 이동으로 처리.
  function onPointerDown(e: React.PointerEvent) {
    if (!appRef.current || storages.length === 0) return
    drag.current = {
      active: true, startX: e.clientX, startY: e.clientY,
      scrollLeft: appRef.current.scrollLeft, moved: false, axis: null,
    }
  }
  function stopDrag() {
    if (!drag.current.active) return
    drag.current.active = false
    drag.current.axis = null
    if (appRef.current) {
      appRef.current.style.cursor = ''
      appRef.current.style.scrollSnapType = ''
    }
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current
    if (!d.active || !appRef.current) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (d.axis === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (d.axis === 'x') {
        appRef.current.style.cursor = 'grabbing'
        appRef.current.style.scrollSnapType = 'none'
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* ignore */ }
      }
    }
    if (d.axis === 'x') {
      if (Math.abs(dx) > 8) d.moved = true
      appRef.current.scrollLeft = d.scrollLeft - dx
      // 이름표를 저장고와 같은 프레임에 이동(비동기 scroll 이벤트 지연으로 한 박자 늦게 따라오던 문제 방지)
      if (labelsInnerRef.current) {
        labelsInnerRef.current.style.transform = `translateX(-${appRef.current.scrollLeft}px)`
      }
    }
  }
  function onClickCapture(e: React.MouseEvent) {
    if (drag.current.moved) {
      e.stopPropagation()
      e.preventDefault()
      drag.current.moved = false
    }
  }
  function navScrollLeft() {
    appRef.current?.scrollBy({ left: -180, behavior: 'smooth' })
  }
  function navScrollRight() {
    appRef.current?.scrollBy({ left: 180, behavior: 'smooth' })
  }

  const floorVar = homeColors?.floor === '__checker__'
    ? 'conic-gradient(#e4e4e4 90deg,#2a2a2a 90deg 180deg,#e4e4e4 180deg 270deg,#2a2a2a 270deg) 0 0/44px 44px'
    : homeColors?.floor
  const homeStyle = {
    ...(homeColors?.wall && { '--home-wall': homeColors.wall }),
    ...(floorVar && { '--home-floor': floorVar }),
    ...(homeColors?.baseboard && { '--home-baseboard': homeColors.baseboard }),
  } as React.CSSProperties

  return (
    <div className={styles.home} style={homeStyle}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>우리 집 주방</h1>
          <p className={styles.subtitle}>
            {totalActive ? `재료 총 ${totalActive}개` : '재료를 등록해 보세요'}
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.paletteBtn} onClick={() => setThemeOpen(v => !v)} aria-label="테마 색상 변경"><UiIcon name="palette" size={22} /></button>
          <div className={styles.menuWrap}>
            <button className={styles.moreBtn} onClick={() => setMenuOpen(v => !v)} aria-label="저장고 메뉴" aria-expanded={menuOpen}><UiIcon name="more-horizontal" size={22} /></button>
            {menuOpen && (
              <>
                <div className={styles.menuBackdrop} onClick={() => setMenuOpen(false)} />
                <div className={styles.menu} role="menu">
                  <button className={styles.menuItem} role="menuitem" onClick={() => { setMenuOpen(false); navigate('/storage/manage') }}>
                    🗂️ 저장고 관리 · 순서 변경
                  </button>
                  <button className={styles.menuItem} role="menuitem" onClick={() => { setMenuOpen(false); navigate('/storage/new') }}>
                    ＋ 저장고 추가
                  </button>
                </div>
              </>
            )}
          </div>
          <Link to="/settings" className={styles.settingsBtn} aria-label="설정">
            <UiIcon name="settings" size={22} />
          </Link>
        </div>
      </header>

      {themeOpen && (
        <ColorThemePanel
          colors={homeColors}
          onChange={async (key, value) => {
            const cur = homeColors ?? {}
            if (value === null) {
              const next = { ...cur }
              delete next[key]
              await db.settings.update(1, { homeColors: next })
            } else {
              await db.settings.update(1, { homeColors: { ...cur, [key]: value } })
            }
          }}
        />
      )}

      <div
        className={styles.scene}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onClickCapture={onClickCapture}
      >
        {/* ── Wall: tile background + window + fridges ── */}
        <div className={styles.wallSection}>
          <div className={styles.wall}>
            <div className={styles.wallGrout} aria-hidden="true" />
            <img src={windowImg} className={styles.windowDecor} alt="" aria-hidden="true" />
            {storages.length === 0 ? (
              hydrated ? <EmptyWall /> : <LoadingWall />
            ) : (
              <>
                {canScrollLeft && (
                  <button className={`${styles.navBtn} ${styles.navBtnLeft}`} onClick={navScrollLeft} aria-label="왼쪽" />
                )}
                {canScrollRight && (
                  <button className={`${styles.navBtn} ${styles.navBtnRight}`} onClick={navScrollRight} aria-label="오른쪽" />
                )}
                <div
                  className={styles.appliances}
                  ref={appRef}
                  onScroll={updateScrollState}
                >
                  {storages.map(s => (
                    <ApplianceWrapSlot
                      key={s.id}
                      storage={s}
                      compartments={allCompartments.filter(c => c.storageId === s.id)}
                      allLots={allLots}
                    />
                  ))}
                  <div className={styles.addSlot}>
                    <Link to="/storage/new" className={styles.addSlotBtn}>
                      <span className={styles.addSlotIcon}>＋</span>
                      <span className={styles.addSlotLabel}>저장고 추가</span>
                    </Link>
                  </div>
                </div>
                {/* Labels row: outside overflow container so not clipped, synced by JS */}
                <div className={styles.labelsRow}>
                  <div ref={labelsInnerRef} className={styles.labelsInner}>
                    {storages.map(s => <ApplianceLabelItem key={s.id} storage={s} />)}
                    <div className={styles.labelSpacer} />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* ── Ground: perspective tile floor + basket + shelf ── */}
        <div className={styles.groundSection}>
          <Link to="/basket" className={styles.basketArea}>
            <div className={styles.basketWrap}>
              <BasketIllustration items={basketItems} width={250} maxIcons={5} />
            </div>
            <span className={styles.basketLabel}>
              냉털 바구니{basketItems.length > 0 ? ` · ${basketItems.length}개` : ''}
            </span>
          </Link>
          <div className={styles.shelf} aria-hidden="true" />
        </div>
      </div>
    </div>
  )
}

function ApplianceWrapSlot({ storage, compartments, allLots }: {
  storage: Storage
  compartments: Compartment[]
  allLots: StockLot[]
}) {
  const navigate = useNavigate()

  const compInfos: CompartmentInfo[] = compartments.map(c => {
    const compLots = allLots.filter(l => l.compartmentId === c.id)
    return {
      id: c.id,
      name: c.name,
      mode: c.mode,
      stockCount: compLots.length,
      urgentCount: compLots.filter(l => l.priorityLevel === 4).length,
    }
  })

  const isLandscape = storage.layoutPreset === 'kimchi_lid'

  return (
    <div className={`${styles.applianceWrap} ${isLandscape ? styles.landscape : ''}`}>
      <StorageIllustration
        layoutPreset={storage.layoutPreset || 'fridge_2door'}
        bodyColor={storage.color}
        compartments={compInfos}
        onSectionClick={compartmentId =>
          navigate(`/storage/${storage.id}/compartment/${compartmentId}`)
        }
      />
    </div>
  )
}

function ApplianceLabelItem({ storage }: { storage: Storage }) {
  const isLandscape = storage.layoutPreset === 'kimchi_lid'
  return (
    <div className={`${styles.labelItem} ${isLandscape ? styles.labelItemLandscape : ''}`}>
      {/* 펠트 패브릭 명찰. 편집은 우상단 더보기 → 저장고 관리에서 */}
      <span className={styles.nameplate}>
        <span className={styles.applianceName}>{storage.name}</span>
      </span>
    </div>
  )
}

function EmptyWall() {
  return (
    <div className={styles.emptyWall}>
      <p className={styles.emptyText}>저장고를 추가하고<br />재료를 등록해 보세요</p>
      <Link to="/storage/new" className={styles.emptyBtn}>저장고 추가하기</Link>
    </div>
  )
}

function LoadingWall() {
  return (
    <div className={styles.emptyWall} aria-busy="true" aria-live="polite">
      <p className={styles.emptyText}>저장고를 불러오는 중…</p>
    </div>
  )
}

function ColorThemePanel({
  colors,
  onChange,
}: {
  colors: { wall?: string; floor?: string; baseboard?: string } | undefined | null
  onChange: (key: ColorKey, value: string | null) => Promise<void>
}) {
  const rows: { key: ColorKey; label: string; palette: string[] }[] = [
    { key: 'wall',      label: '벽',      palette: WALL_COLORS  },
    { key: 'baseboard', label: '걸레받이', palette: BASE_COLORS  },
    { key: 'floor',     label: '바닥',    palette: FLOOR_COLORS },
  ]

  return (
    <div className={styles.themePanel}>
      {rows.map(({ key, label, palette }) => {
        const current = colors?.[key] ?? DEFAULTS[key]
        return (
          <div key={key} className={styles.themeRow}>
            <span className={styles.themeRowLabel}>{label}</span>
            <div className={styles.themeSwatches} ref={themeSwatchesRef}>
              {palette.map(color => (
                <button
                  key={color}
                  className={`${styles.swatch} ${current === color ? styles.swatchActive : ''}`}
                  style={color === '__checker__'
                    ? { backgroundImage: 'conic-gradient(#e4e4e4 90deg,#2a2a2a 90deg 180deg,#e4e4e4 180deg 270deg,#2a2a2a 270deg)', backgroundSize: '8px 8px' }
                    : { background: color }
                  }
                  onClick={() => onChange(key, color)}
                  aria-label={color === '__checker__' ? '체커보드' : color}
                />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
