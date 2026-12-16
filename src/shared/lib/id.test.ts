import { afterEach, describe, expect, it, vi } from 'vitest'
import { newId } from './id'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('newId', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is a random UUID', () => {
    expect(newId()).toMatch(UUID_V4)
  })

  it('without randomUUID (a plain http link), it still makes unique UUIDs', () => {
    const real = globalThis.crypto
    const getRandomValues = vi.fn(<T extends ArrayBufferView>(a: T) => real.getRandomValues(a as never) as T)
    vi.stubGlobal('crypto', { getRandomValues }) // no randomUUID, as on a plain http link
    const ids = new Set(Array.from({ length: 1000 }, () => newId()))
    expect(ids.size).toBe(1000)
    for (const id of ids) expect(id).toMatch(UUID_V4)
    expect(getRandomValues).toHaveBeenCalledTimes(1000)
  })
})
