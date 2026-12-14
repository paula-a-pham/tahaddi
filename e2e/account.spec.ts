import { expect, test } from '@playwright/test'
import { checkScreen } from './helpers.ts'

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
