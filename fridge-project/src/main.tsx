import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import './styles/tokens.css'
import './styles/global.css'

// Prevent browser from restoring scroll positions on back/forward navigation
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

// 재배포 후 서비스워커가 캐시한 옛 index가 사라진 청크(예: recipes-*.js)를 import하면
// 동적 import가 404로 실패한다. 이 경우 한 번만 새로고침해 최신 HTML/청크를 받는다.
window.addEventListener('vite:preloadError', () => {
  if (sessionStorage.getItem('chunk-reloaded') === '1') return
  sessionStorage.setItem('chunk-reloaded', '1')
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
