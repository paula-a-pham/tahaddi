import { expect, test } from '@playwright/test'
import { checkScreen } from './helpers.ts'

// The (i) button opens the guide at the part for the screen you're on; its row of parts jumps between them.
test('guide: opens at this screen, jumps between parts, and closes', async ({ page }, info) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'دليل الاستخدام' }).click()
  const guide = page.getByRole('dialog', { name: 'دليل الاستخدام' })
  const parts = guide.getByRole('navigation', { name: 'أقسام الدليل' })
  await expect(parts.getByRole('button', { name: 'الشاشة الرئيسية' })).toHaveAttribute('aria-current', 'true')
  await expect(guide.getByRole('heading', { name: 'الشاشة الرئيسية' })).toBeInViewport()
  await checkScreen(page, 'guide', info, { fullPage: false })

  await parts.getByRole('button', { name: 'الحساب' }).click()
  await expect(parts.getByRole('button', { name: 'الحساب' })).toHaveAttribute('aria-current', 'true')
  await expect(guide.getByRole('heading', { name: 'الحساب' })).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(guide).toBeHidden()

  // From the editor it opens at the editor's part.
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  await page.getByRole('button', { name: 'دليل الاستخدام' }).click()
  await expect(parts.getByRole('button', { name: 'تجهيز المباراة' })).toHaveAttribute('aria-current', 'true')
  await expect(guide.getByRole('heading', { name: 'تجهيز المباراة' })).toBeInViewport()
  await guide.locator('.modal__foot').getByRole('button', { name: 'تم' }).click()
  await expect(guide).toBeHidden()
})
