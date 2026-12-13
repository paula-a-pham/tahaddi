import { describe, expect, it } from 'vitest'
import { db } from '@/shared/db'
import { getCompetition, loadCompetition, setCompetition, useCompetitionStore } from './store'

describe('competition name', () => {
  it('is saved on the device and read back', async () => {
    setCompetition('دوري 2026')
    await new Promise((r) => setTimeout(r, 20))
    useCompetitionStore.setState({ name: '' })
    await loadCompetition()
    expect(getCompetition()).toBe('دوري 2026')
  })

  it('is empty when nothing was saved', async () => {
    await db.values.clear()
    await loadCompetition()
    expect(getCompetition()).toBe('')
  })
})
