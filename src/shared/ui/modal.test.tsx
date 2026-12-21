import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Modal } from './modal'

const box = (title: string) => (
  <Modal title={title} closeLabel="x" onClose={() => {}} footer={null}>
    {title}
  </Modal>
)

describe('popup', () => {
  it('stops the page behind from scrolling, and lets it scroll again when the last popup closes', () => {
    const { rerender, unmount } = render(<>{box('a')}</>)
    expect(document.body.style.overflow).toBe('hidden')
    rerender(
      <>
        {box('a')}
        {box('b')}
      </>,
    )
    rerender(<>{box('a')}</>)
    expect(document.body.style.overflow).toBe('hidden') // one still open
    unmount()
    expect(document.body.style.overflow).toBe('')
  })

  it('lets the page scroll again when two popups close at the same moment', () => {
    const { unmount } = render(
      <>
        {box('a')}
        {box('b')}
      </>,
    )
    unmount()
    expect(document.body.style.overflow).toBe('')
  })
})
