import { useRef, useState, useEffect, useLayoutEffect } from 'react'
import windowImg from '../assets/window4.png'
import icSetting from '../assets/ic-setting2.png'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { useStorages, useCompartments } from '../hooks/useStorages'
import { useStockLots } from '../hooks/useStockLots'
import StorageIllustration, { type CompartmentInfo } from '../components/storage/StorageIllustration'
import { BasketIllustration, type BasketItem } from '../components/basket/BasketIllustration'
import { useBasketEntries, useBasketLots } from '../hooks/useBasket'
import type { Storage, Compartment, StockLot } from '../db/types'
import styles from './Home.module.css'

export default function HomePage() {
  const location = useLocation()
  const homeColors = useLiveQuery(() => db.settings.get(1).then(s => s?.homeColors), [])
  const storages = useStorages()
  const allCompartments = useCompartments()
  const allLots = useStockLots()
  const totalActive = allLots.length
  const basketEntries = useBasketEntries()
  const basketLots = useBasketLots(basketEntries)
  const basketItems: BasketItem[] = basketLots.map(l => ({ id: l.id, icon: l.icon }))

  const appRef = useRef<HTMLDivElement>(null)
  const labelsInnerRef = useRef<HTMLDivElement>(null)
  const drag = useRef({ active: false, startX: 0, scrollLeft: 0, moved: false })
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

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

  function onMouseDown(e: React.MouseEvent) {
    if (!appRef.current) return
    drag.current = { active: true, startX: e.pageX, scrollLeft: appRef.current.scrollLeft, moved: false }
    appRef.current.style.cursor = 'grabbing'
    appRef.current.style.scrollSnapType = 'none'
  }
  function stopDrag() {
    drag.current.active = false
    if (!appRef.current) return
    appRef.current.style.cursor = ''
    appRef.current.style.scrollSnapType = ''
  }
  function onMouseMove(e: React.MouseEvent) {
    if (!drag.current.active || !appRef.current) return
    e.preventDefault()
    const delta = e.pageX - drag.current.startX
    if (Math.abs(delta) > 10) drag.current.moved = true
    appRef.current.scrollLeft = drag.current.scrollLeft - delta * 0.6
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

  const homeStyle = {
    ...(homeColors?.wall && { '--home-wall': homeColors.wall }),
    ...(homeColors?.floor && { '--home-floor': homeColors.floor }),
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
          <Link to="/settings" className={styles.settingsBtn} aria-label="설정">
            <img src={icSetting} alt="" aria-hidden="true" className={styles.settingsIcon} />
          </Link>
        </div>
      </header>

      <div className={styles.scene}>
        {/* ── Wall: tile background + window + fridges ── */}
        <div className={styles.wallSection}>
          <div className={styles.wall}>
            <img src={windowImg} className={styles.windowDecor} alt="" aria-hidden="true" />
            {storages.length === 0 ? (
              <EmptyWall />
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
                  onMouseDown={onMouseDown}
                  onMouseUp={stopDrag}
                  onMouseLeave={stopDrag}
                  onMouseMove={onMouseMove}
                  onScroll={updateScrollState}
                  onClickCapture={onClickCapture}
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
              <BasketIllustration items={basketItems} width={250} maxIcons={4} />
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
      <span className={styles.applianceName}>{storage.name}</span>
      <Link
        to={`/storage/${storage.id}/edit`}
        className={styles.editBtn}
        aria-label="편집"
        onClick={e => e.stopPropagation()}
      >✏️</Link>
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
