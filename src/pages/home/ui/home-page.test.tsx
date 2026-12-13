import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useMatchesStore } from '@/entities/match'
import { HomePage } from './home-page'

beforeEach(() => {
  useMatchesStore.setState({ matches: [], loaded: true })
})

describe('HomePage', () => {
  it('invites to make the first match when there are none', () => {
    render(<HomePage />)
    expect(screen.getByRole('button', { name: /مباراة جديدة/ })).toHaveTextContent('جهّز أول مباراة')
  })

  it('adds a numbered draft card for each new match', () => {
    render(<HomePage />)
    fireEvent.click(screen.getByRole('button', { name: /مباراة جديدة/ }))
    fireEvent.click(screen.getByRole('button', { name: /مباراة جديدة/ }))
    expect(screen.getByRole('heading', { name: 'المباراة رقم 1' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'المباراة رقم 2' })).toBeInTheDocument()
    expect(screen.getAllByText('مسودة')).toHaveLength(2)
  })

  it('copies a match', () => {
    render(<HomePage />)
    fireEvent.click(screen.getByRole('button', { name: /مباراة جديدة/ }))
    fireEvent.click(screen.getByRole('button', { name: 'نسخ' }))
    expect(screen.getByRole('heading', { name: 'المباراة رقم 2' })).toBeInTheDocument()
  })

  it('deletes a match only after the organizer agrees', () => {
    render(<HomePage />)
    fireEvent.click(screen.getByRole('button', { name: /مباراة جديدة/ }))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    fireEvent.click(screen.getByRole('button', { name: 'حذف' }))
    expect(screen.getByRole('heading', { name: 'المباراة رقم 1' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'حذف' }))
    expect(screen.queryByRole('heading', { name: 'المباراة رقم 1' })).not.toBeInTheDocument()
    expect(confirm).toHaveBeenCalledWith('حذف "المباراة رقم 1"؟ لا يمكن التراجع عن ذلك.')
  })
})
