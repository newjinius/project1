import { NavLink, useLocation } from 'react-router-dom'
import styles from './TabBar.module.css'

const TABS = [
  { path: '/',       label: '우리 집', icon: '🏠' },
  { path: '/basket', label: '냉털',    icon: '🧺' },
  { path: '/recipe', label: '레시피',  icon: '📖' },
  { path: '/diary',  label: '경영일지', icon: '📊' },
]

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
          <span className={styles.tabIcon} aria-hidden="true">{tab.icon}</span>
          <span className={styles.tabLabel}>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
