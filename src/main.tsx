import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initScroll } from './lib/scroll'

// Before React renders: every ScrollTrigger the sections create must see the Lenis
// scrollerProxy already registered (child effects run before any App-level effect).
const disposeScroll = initScroll()
if (import.meta.hot) import.meta.hot.dispose(disposeScroll)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
