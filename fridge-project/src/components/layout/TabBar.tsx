import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { navImage } from '../../lib/feltAssets'
import styles from './TabBar.module.css'

const TABS = [
  { path: '/',       label: '우리 집', icon: '🏠', navKey: 'home' },
  { path: '/basket', label: '냉털',    icon: '🧺', navKey: 'basket' },
  { path: '/recipe', label: '레시피',  icon: '📖', navKey: 'recipe' },
  { path: '/diary',  label: '경영일지', icon: '📊', navKey: 'diary' },
]

function TabIcon({ navKey, emoji }: { navKey: string; emoji: string }) {
  const [failed, setFailed] = useState(false)
  const src = navImage(navKey)
  if (!src || failed) return <span aria-hidden="true">{emoji}</span>
  return <img src={src} alt="" aria-hidden="true" width={29} height={29} onError={() => setFailed(true)} style={{ width: 29, height: 29, objectFit: 'contain' }} />
}

export default function TabBar() {
  const location = useLocation()

  /* Hide tab bar on sub-pages */
  const hiddenPaths = ['/storage/', '/stock/', '/settings']
  const hide = hiddenPaths.some(p => location.pathname.startsWith(p))
  if (hide) return null

  return (
    <nav className={styles.tabBar} aria-label="주 메뉴">
      {TABS.map(tab => (
        <NavLink
          key={tab.path}
          to={tab.path}
          end={tab.path === '/'}
          className={({ isActive }) =>
            `${styles.tab}${isActive ? ` ${styles.tabActive}` : ''}`
          }
        >
          <span className={styles.tabIcon} aria-hidden="true"><TabIcon navKey={tab.navKey} emoji={tab.icon} /></span>
          <span className={styles.tabLabel}>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
