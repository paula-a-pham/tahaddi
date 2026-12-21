import { expect, test, type Page } from '@playwright/test'

// Two tabs of the app on one device share the storage. Each must show what the other changed,
// and the account must never get a delete for a match only the other tab knew about.
test.use({ serviceWorkers: 'block' })

/** A made-up sign-in and fake Supabase replies: nothing reaches the real project. Returns the match rows uploaded. */
async function fakeAccount(page: Page, uploaded: { id: string; deleted: boolean; data: unknown }[]) {
  await page.route('**/rest/v1/**', (route) => {
    const req = route.request()
    if (req.method() === 'POST' && req.url().includes('/matches')) uploaded.push(...req.postDataJSON())
    return route.fulfill({ json: [] })
  })
  await page.route('**/auth/v1/user', (route) => route.fulfill({ json: { id: 'u1', email: 'me@example.com' } }))
  await page.addInitScript(() => {
    const now = Math.floor(Date.now() / 1000)
    const session = {
      access_token: ['fake', btoa('{"sub":"u1"}'), 'token'].join('.'), // a made-up sign-in, never sent anywhere
      refresh_token: 'r',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: now + 3600,
      user: { id: 'u1', email: 'me@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
    }
    localStorage.setItem('sb-nlnyrkrfbsjhtwbjylsw-auth-token', JSON.stringify(session))
  })
}

test('tabs: each shows what the other changed', async ({ context }) => {
  const one = await context.newPage()
  const two = await context.newPage()
  await one.goto('/')
  await two.goto('/')

  await one.locator('input[type="file"]').setInputFiles('e2e/fixtures/played-match.json')
  await expect(one.locator('.match--played')).toHaveCount(1)
  await expect(two.locator('.match--played')).toHaveCount(1)

  await two.locator('.match--played').getByRole('button', { name: 'حذف', exact: true }).click()
  await two.locator('.modal--confirm .modal__foot .btn--bad').click()
  await expect(two.locator('.match--played')).toHaveCount(0)
  await expect(one.locator('.match--played')).toHaveCount(0)
})

test('tabs: a tab that never saw a match uploads it, not a delete', async ({ context }) => {
  const uploaded: { id: string; deleted: boolean; data: unknown }[] = []
  const one = await context.newPage()
  const two = await context.newPage()
  await fakeAccount(one, uploaded)
  await fakeAccount(two, uploaded)
  await one.goto('/')
  await two.goto('/')
  await expect(one.getByRole('button', { name: /^الحساب/ })).toBeVisible()

  // Tab one imports; tab two syncs first (as its 30-second sync would), before tab one does.
  await one.locator('input[type="file"]').setInputFiles('e2e/fixtures/played-match.json')
  await two.evaluate(() => dispatchEvent(new Event('online')))
  await expect.poll(() => uploaded.length).toBeGreaterThan(0)
  await one.waitForTimeout(2500) // tab one's own sync too
  expect(uploaded.filter((r) => r.deleted)).toEqual([])
  expect(uploaded.every((r) => r.data)).toBe(true)
  await expect(one.locator('.match--played')).toHaveCount(1)
  await expect(two.locator('.match--played')).toHaveCount(1)
})
