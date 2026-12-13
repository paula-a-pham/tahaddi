import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/cairo'
import '../styles/base.css'
import { DisplayScreen } from '@/pages/display'

// The audience screen is its own page (display.html), opened by the organizer in a second window.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DisplayScreen />
  </StrictMode>,
)
