import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TEXTS } from '@/shared/texts'
import { App } from './app'

describe('App', () => {
  it('shows the app name as the main heading', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(TEXTS.appName)
  })

  it('shows the tagline', () => {
    render(<App />)
    expect(screen.getByText(TEXTS.tagline)).toBeInTheDocument()
  })
})
