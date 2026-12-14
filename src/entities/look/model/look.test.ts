import { describe, expect, it } from 'vitest'
import { db } from '@/shared/db'
import { getLook, loadLook, updateLook, useLookStore } from './store'
import { DEFAULT_LOOK, normalizeLook } from './types'

describe('look', () => {
  it('keeps only known themes and only image logos', () => {
    expect(normalizeLook({ theme: 'christmas', appName: 'دوري', logo: 'data:image/png;base64,AA' })).toEqual({
      theme: 'christmas',
      appName: 'دوري',
      logo: 'data:image/png;base64,AA',
    })
    expect(normalizeLook({ theme: 'other', appName: 5, logo: 'https://example.com/x.png' })).toEqual(DEFAULT_LOOK)
    expect(normalizeLook(null)).toEqual(DEFAULT_LOOK)
  })

  it('is saved on the device and read back', async () => {
    await db.values.clear()
    updateLook({ theme: 'christmas', appName: 'دوري الأبطال' })
    await new Promise((r) => setTimeout(r, 20))
    useLookStore.setState({ look: DEFAULT_LOOK })
    await loadLook()
    expect(getLook()).toEqual({ theme: 'christmas', appName: 'دوري الأبطال', logo: null })
  })
})
