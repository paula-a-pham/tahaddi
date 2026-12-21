import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useMatchesStore } from '@/entities/match'
import { ConfirmHost } from '@/shared/ui'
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

  it('deletes a match only after the organizer agrees, in the app\'s own popup', async () => {
    render(
      <>
        <HomePage />
        <ConfirmHost />
      </>,
    )
    fireEvent.click(screen.getByRole('button', { name: /مباراة جديدة/ }))
    const card = screen.getByRole('heading', { name: 'المباراة رقم 1' }).closest('article')!
    fireEvent.click(within(card).getByRole('button', { name: 'حذف' }))
    let ask = await screen.findByRole('dialog', { name: 'حذف المباراة؟' })
    expect(ask).toHaveTextContent('ستُحذف "المباراة رقم 1" ولا يمكن التراجع عن ذلك.')
    fireEvent.click(within(ask.querySelector('.modal__foot') as HTMLElement).getByRole('button', { name: 'إلغاء' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'المباراة رقم 1' })).toBeInTheDocument()

    fireEvent.click(within(card).getByRole('button', { name: 'حذف' }))
    ask = await screen.findByRole('dialog', { name: 'حذف المباراة؟' })
    fireEvent.click(within(ask).getByRole('button', { name: 'حذف' }))
    expect(await screen.findByRole('button', { name: /مباراة جديدة/ })).toHaveTextContent('جهّز أول مباراة')
  })
})
