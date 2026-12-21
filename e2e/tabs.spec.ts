import { expect, test } from '@playwright/test'
import { confirmYes, fakeAccount, type AccountLog } from './helpers.ts'

// Two tabs of the app on one device share the storage. Each must show what the other changed,
// and the account must never get a delete for a match only the other tab knew about.
test.use({ serviceWorkers: 'block' })

test('tabs: each shows what the other changed', async ({ context }) => {
  const one = await context.newPage()
  const two = await context.newPage()
  await one.goto('/')
  await two.goto('/')

  await one.locator('input[type="file"]').setInputFiles('e2e/fixtures/played-match.json')
  await expect(one.locator('.match--played')).toHaveCount(1)
  await expect(two.locator('.match--played')).toHaveCount(1)

  await two.locator('.match--played').getByRole('button', { name: 'حذف', exact: true }).click()
  await confirmYes(two)
  await expect(two.locator('.match--played')).toHaveCount(0)
  await expect(one.locator('.match--played')).toHaveCount(0)
})

test('tabs: a tab that never saw a match uploads it, not a delete', async ({ context }) => {
  const log: AccountLog = { uploaded: [], deletes: [] }
  const uploaded = log.uploaded
  const one = await context.newPage()
  const two = await context.newPage()
  await fakeAccount(one, log)
  await fakeAccount(two, log)
  await one.goto('/')
  await two.goto('/')
  await expect(one.getByRole('button', { name: /^الحساب/ })).toBeVisible()

  // Tab one imports; tab two syncs first (as its 30-second sync would), before tab one does.
  await one.locator('input[type="file"]').setInputFiles('e2e/fixtures/played-match.json')
  await two.evaluate(() => dispatchEvent(new Event('online')))
  await expect.poll(() => uploaded.length).toBeGreaterThan(0)
  await one.waitForTimeout(2500) // tab one's own sync too
  expect(uploaded.filter((r) => r.deleted)).toEqual([])
  expect(log.deletes).toEqual([])
  expect(uploaded.every((r) => r.data)).toBe(true)
  await expect(one.locator('.match--played')).toHaveCount(1)
  await expect(two.locator('.match--played')).toHaveCount(1)
})
