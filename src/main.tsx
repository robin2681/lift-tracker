import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/archivo/latin-700.css'
import '@fontsource/archivo/latin-800.css'
import './index.css'
import App from './App.tsx'
import { boot } from './lib/store'
import { initWhoop, syncWhoop } from './lib/whoop'

boot().then(initWhoop)
// Pick up new WHOOP data when the app comes back to the screen.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return
  try {
    const last = Number(localStorage.getItem('lifts.whoop.last')) || 0
    if (localStorage.getItem('lifts.whoop') && Date.now() - last > 30 * 60_000) syncWhoop()
  } catch { /* storage blocked */ }
})
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
