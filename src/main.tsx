import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/archivo/latin-700.css'
import '@fontsource/archivo/latin-800.css'
import './index.css'
import App from './App.tsx'
import { boot } from './lib/store'

boot()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
