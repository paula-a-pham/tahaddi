import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/cairo'
import './styles/base.css'
import './styles/organizer.css'
import { loadMatches } from '@/entities/match'
import { App } from './app'

const root = createRoot(document.getElementById('root')!)

// Read the saved data first, so the first screen already shows it.
loadMatches().finally(() => {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
