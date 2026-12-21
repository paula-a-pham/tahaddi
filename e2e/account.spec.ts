import { expect, test } from '@playwright/test'
import { checkScreen, confirmYes, fakeAccount } from './helpers.ts'

// No real sign-in here (that would make accounts in the live project): the dialog, its checks, and offline.
test('account: the dialog, its checks, and signing in without internet', async ({ page, context }, info) => {
  await page.goto('/')
  await checkScreen(page, 'topbar-account', info, { fullPage: false })
  await page.getByRole('button', { name: /^الحساب/ }).click()
  const dialog = page.getByRole('dialog', { name: 'الحساب' })
  await expect(dialog.getByRole('button', { name: 'تسجيل الدخول', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await checkScreen(page, 'account-signin', info, { fullPage: false })

  // A new account needs a password of 8 characters or more.
  await dialog.getByRole('button', { name: 'حساب جديد' }).click()
  await dialog.getByLabel('البريد الإلكتروني').fill('someone@example.com')
  await dialog.getByLabel(/كلمة المرور/).fill('short')
  await dialog.getByRole('button', { name: 'إنشاء الحساب' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('كلمة المرور يجب أن تكون 8 أحرف على الأقل.')

  // Without internet it says so.
  await context.setOffline(true)
  await dialog.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click()
  await dialog.getByLabel(/كلمة المرور/).fill('a-long-password')
  await dialog.getByRole('button', { name: 'دخول', exact: true }).click()
  await expect(dialog.getByRole('alert')).toHaveText('تحتاج اتصالاً بالإنترنت.')
  await context.setOffline(false)

  // Forgot password.
  await dialog.getByRole('button', { name: 'نسيت كلمة المرور؟' }).click()
  await expect(dialog.getByRole('heading', { name: 'استعادة كلمة المرور' })).toBeVisible()
  await checkScreen(page, 'account-reset', info, { fullPage: false })
})

// Supabase's answers are faked in the browser, so nothing reaches the real project.
test('account: a new account waits for its activation link; signing in before that says so', async ({ page }, info) => {
  const auth = '**/auth/v1/**'
  await page.route(auth, async (route) => {
    const url = route.request().url()
    if (url.includes('/signup'))
      return route.fulfill({ json: { id: 'u1', email: 'new@example.com', identities: [{ id: 'i1' }], confirmation_sent_at: new Date().toISOString() } })
    if (url.includes('/token'))
      return route.fulfill({ status: 400, json: { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' } })
    if (url.includes('/resend')) return route.fulfill({ json: {} })
    return route.continue()
  })
  await page.goto('/')
  await page.getByRole('button', { name: /^الحساب/ }).click()
  const dialog = page.getByRole('dialog', { name: 'الحساب' })
  await dialog.getByRole('button', { name: 'حساب جديد' }).click()
  await dialog.getByLabel('البريد الإلكتروني').fill('new@example.com')
  await dialog.getByLabel(/كلمة المرور/).fill('a-long-password')
  await dialog.getByRole('button', { name: 'إنشاء الحساب' }).click()
  await expect(dialog.getByRole('status')).toContainText('أرسلنا رابط التفعيل إلى new@example.com. افتحه من هذا الجهاز، وسيعمل حسابك.')
  await checkScreen(page, 'account-confirm', info, { fullPage: false })

  await dialog.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click()
  await dialog.getByRole('button', { name: 'دخول', exact: true }).click()
  await expect(dialog.getByRole('alert')).toHaveText('لم يتم تفعيل هذا الحساب بعد. افتح رابط التفعيل في بريدك.')
  await dialog.getByRole('button', { name: 'إعادة إرسال رابط التفعيل' }).click()
  await expect(page.getByText('أعدنا إرسال رابط التفعيل.')).toBeVisible()
})

// A fake signed-in session and fake Supabase replies: nothing reaches the real project.
// No offline setup here: its "ready offline" message could replace the "password saved" one mid-check.
test.describe(() => {
  test.use({ serviceWorkers: 'block' })
  test('account: the forgot-password link asks for the new password', async ({ page }) => {
    await page.route('**/rest/v1/**', (route) => route.fulfill({ json: [] }))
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
    await page.goto('/?reset=1')
    const dialog = page.getByRole('dialog', { name: 'كلمة مرور جديدة' })
    await expect(dialog).toBeVisible()
    await expect(page).not.toHaveURL(/reset=1/)
    await dialog.getByLabel(/كلمة المرور/).fill('short')
    await dialog.getByRole('button', { name: 'حفظ كلمة المرور' }).click()
    await expect(dialog.getByRole('alert')).toHaveText('كلمة المرور يجب أن تكون 8 أحرف على الأقل.')
    await dialog.getByLabel(/كلمة المرور/).fill('a-new-long-password')
    await dialog.getByRole('button', { name: 'حفظ كلمة المرور' }).click()
    await expect(page.getByText('تم حفظ كلمة المرور الجديدة.')).toBeVisible()
    await expect(dialog).toBeHidden()
  })

  test('account: signing in on a device with matches asks about them; an answer closes both popups', async ({ page }) => {
    const user = { id: 'u1', email: 'me@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
    await page.route('**/rest/v1/**', (route) => route.fulfill({ json: [] }))
    await page.route('**/auth/v1/**', (route) => {
      const url = route.request().url()
      if (url.includes('/token')) {
        const access_token = ['fake', Buffer.from('{"sub":"u1"}').toString('base64'), 'token'].join('.') // a made-up sign-in, never sent anywhere
        return route.fulfill({ json: { access_token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } })
      }
      if (url.includes('/user')) return route.fulfill({ json: user })
      return route.fulfill({ json: {} })
    })
    await page.goto('/')
    await page.locator('input[type="file"]').setInputFiles('e2e/fixtures/played-match.json')
    await expect(page.locator('.match--played')).toHaveCount(1)

    await page.getByRole('button', { name: /^الحساب/ }).click()
    const dialog = page.getByRole('dialog', { name: 'الحساب' })
    await dialog.getByLabel('البريد الإلكتروني').fill('me@example.com')
    await dialog.getByLabel('كلمة المرور').fill('a-long-password')
    await dialog.getByRole('button', { name: 'دخول', exact: true }).click()
    const ask = page.getByRole('dialog', { name: 'مباريات على هذا الجهاز' })
    await ask.locator('.modal__foot').getByRole('button', { name: 'إضافتها إلى حسابي' }).click() // ✕ has the same name
    await expect(ask).toBeHidden()
    await expect(dialog).toBeHidden()
    // Both popups closed together: the page scrolls again.
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('')
    await expect(page.locator('.match--played')).toHaveCount(1)
  })

  test('account: signing in closes the account popup once the first sync is done', async ({ page }) => {
    const user = { id: 'u1', email: 'me@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
    await page.route('**/rest/v1/**', (route) => route.fulfill({ json: [] }))
    await page.route('**/auth/v1/**', (route) => {
      const url = route.request().url()
      if (url.includes('/token')) {
        const access_token = ['fake', Buffer.from('{"sub":"u1"}').toString('base64'), 'token'].join('.') // a made-up sign-in, never sent anywhere
        return route.fulfill({ json: { access_token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } })
      }
      if (url.includes('/user')) return route.fulfill({ json: user })
      return route.fulfill({ json: {} })
    })
    await page.goto('/')
    await page.getByRole('button', { name: /^الحساب/ }).click()
    const dialog = page.getByRole('dialog', { name: 'الحساب' })
    await dialog.getByLabel('البريد الإلكتروني').fill('me@example.com')
    await dialog.getByLabel('كلمة المرور').fill('a-long-password')
    await dialog.getByRole('button', { name: 'دخول', exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('button', { name: 'الحساب — كل شيء محفوظ في حسابك' })).toBeVisible()

    // Opened again later, it stays open after a sync.
    await page.getByRole('button', { name: /^الحساب/ }).click()
    await dialog.getByRole('button', { name: 'مزامنة الآن' }).click()
    await page.waitForTimeout(500)
    await expect(dialog).toBeVisible()
  })

  test('account: deleting a match removes it from the account, not just marks it', async ({ page }) => {
    const log = await fakeAccount(page)
    await page.goto('/')
    await page.locator('input[type="file"]').setInputFiles('e2e/fixtures/played-match.json')
    await expect.poll(() => log.uploaded.length).toBeGreaterThan(0)
    await page.locator('.match--played').getByRole('button', { name: 'حذف', exact: true }).click()
    await confirmYes(page)
    await expect.poll(() => log.deletes.join()).toContain('1042d97b-7447-4645-8c26-de23f75e2a88')
    expect(log.uploaded.filter((r) => r.deleted || !r.data)).toEqual([])
  })
})

// The account holds 25 matches; signing in on a device with one more asks which to keep.
test.describe(() => {
  test.use({ serviceWorkers: 'block' })
  test('account: over the limit, the organizer picks which matches to keep', async ({ page }, info) => {
    const user = { id: 'u1', email: 'me@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
    // A fake account (nothing reaches the real project): 25 matches, kept as the server would.
    const rows = new Map(
      Array.from({ length: 25 }, (_, i) => [
        `acc-${i}`,
        { id: `acc-${i}`, data: { id: `acc-${i}`, number: i + 1, status: 'ready' }, deleted: false, updated_at: 1, server_updated_at: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z` },
      ]),
    )
    const deleted: string[] = []
    await page.route('**/rest/v1/matches**', async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      if (req.method() === 'DELETE') {
        const ids = (decodeURIComponent(url.search).match(/id=in\.\((.*?)\)/)?.[1] ?? '').split(',').map((x) => x.replace(/"/g, ''))
        ids.forEach((id) => rows.delete(id))
        deleted.push(...ids)
        return route.fulfill({ json: [] })
      }
      if (req.method() === 'POST') {
        for (const r of req.postDataJSON()) rows.set(r.id, { ...r, deleted: false, server_updated_at: new Date().toISOString() })
        return route.fulfill({ json: [] })
      }
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const limit = Number(url.searchParams.get('limit') ?? 1000)
      return route.fulfill({ json: [...rows.values()].slice(offset, offset + limit) })
    })
    await page.route('**/rest/v1/settings**', (route) => route.fulfill({ json: [] }))
    await page.route('**/auth/v1/**', (route) => {
      const url = route.request().url()
      if (url.includes('/token')) {
        const access_token = ['fake', Buffer.from('{"sub":"u1"}').toString('base64'), 'token'].join('.') // a made-up sign-in, never sent anywhere
        return route.fulfill({ json: { access_token, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user } })
      }
      if (url.includes('/user')) return route.fulfill({ json: user })
      return route.fulfill({ json: {} })
    })
    await page.goto('/')
    await page.locator('input[type="file"]').setInputFiles('e2e/fixtures/played-match.json')
    await expect(page.locator('.match--played')).toHaveCount(1)
    await expect(page.locator('.toast.show')).toHaveCount(0, { timeout: 10_000 })

    await page.getByRole('button', { name: /^الحساب/ }).click()
    const dialog = page.getByRole('dialog', { name: 'الحساب' })
    await dialog.getByLabel('البريد الإلكتروني').fill('me@example.com')
    await dialog.getByLabel('كلمة المرور').fill('a-long-password')
    await dialog.getByRole('button', { name: 'دخول', exact: true }).click()

    const keep = page.getByRole('dialog', { name: 'اختر المباريات التي تبقى' })
    await expect(keep.locator('.keep-list .keep-row')).toHaveCount(26)
    await expect(keep.locator('.keep-row__where.is-account')).toHaveCount(25)
    await expect(keep.locator('.keep-list').getByText('على هذا الجهاز')).toHaveCount(1)
    const save = keep.getByRole('button', { name: 'حفظ المختارة' })
    await expect(save).toBeDisabled()

    // "Select the first 25": the 25 of the account. The device's one can't be added until one is unticked.
    await keep.getByText('تحديد أول 25').click()
    await expect(keep.getByText('المختارة: 25 من 25')).toBeVisible()
    const deviceRow = keep.locator('.keep-list .keep-row').last()
    await expect(deviceRow.getByRole('checkbox')).toBeDisabled()
    await keep.locator('.keep-list .keep-row').first().getByRole('checkbox').uncheck()
    await deviceRow.getByRole('checkbox').check()
    await expect(keep.getByText('المختارة: 25 من 25')).toBeVisible()
    await keep.locator('.modal__body').evaluate((el) => el.scrollTo(0, 0))
    await checkScreen(page, 'account-keep', info, { fullPage: false })

    await save.click()
    await confirmYes(page)
    await expect(keep).toBeHidden()
    await expect(dialog).toBeHidden()
    // Both popups closed together: the page scrolls again.
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('')
    await expect.poll(() => deleted).toEqual(['acc-0'])
    await expect.poll(() => rows.has('1042d97b-7447-4645-8c26-de23f75e2a88')).toBe(true)

    // The device now has the account's 25: no room for a new one.
    await expect(page.locator('.page-head .count')).toHaveText('25 من 25')
    await page.locator('.match--new').click()
    await expect(page.getByText('يتسع حسابك لـ 25 مباراة. احذف مباراة لتضيف أخرى.')).toBeVisible()
    await expect(page).not.toHaveURL(/editor/)
  })
})
