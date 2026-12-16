import { afterEach, describe, expect, it, vi } from 'vitest'
import { isLargeScreen } from './screen'

function device(width: number, height: number, mouse: boolean) {
  vi.stubGlobal('screen', { width, height })
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(any-pointer: fine)' && mouse }))
}

describe('isLargeScreen', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('a laptop or desktop is large', () => {
    device(1366, 768, true)
    expect(isLargeScreen()).toBe(true)
    device(1920, 1080, true)
    expect(isLargeScreen()).toBe(true)
  })

  it('a phone is small, upright or sideways', () => {
    device(390, 844, false)
    expect(isLargeScreen()).toBe(false)
    device(844, 390, false)
    expect(isLargeScreen()).toBe(false)
  })

  it('a tablet is small, even one wider than 1024 px', () => {
    device(820, 1180, false)
    expect(isLargeScreen()).toBe(false)
    device(1366, 1024, false)
    expect(isLargeScreen()).toBe(false)
  })

  it('a small screen with a mouse is still small', () => {
    device(800, 600, true)
    expect(isLargeScreen()).toBe(false)
  })
})
