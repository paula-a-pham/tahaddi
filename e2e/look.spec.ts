import { expect, test } from '@playwright/test'
import { checkScreen, makeMatch } from './helpers.ts'


test('look: Christmas theme, app name, and a logo, on both screens', async ({ page, isMobile }, info) => {
  await page.goto('/')
  await makeMatch(page)
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  const dialog = page.getByRole('dialog', { name: 'الإعدادات' })
  await dialog.getByRole('button', { name: 'عيد الميلاد' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas')
  await expect(page.locator('canvas.snow')).toHaveCount(1)
  await dialog.getByLabel('اسم التطبيق').fill('دوري الأبطال')
  await expect(page.locator('.brand__text strong')).toHaveText('دوري الأبطال')
  await expect(page).toHaveTitle(/دوري الأبطال/)
  // A small red square, made as a PNG file by the browser.
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    g.fillStyle = '#d6293a'
    g.fillRect(0, 0, 64, 64)
    return c.toDataURL('image/png').split(',')[1]
  })
  await dialog.locator('input[type="file"]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect(page.locator('.brand .brand__logo img')).toBeVisible()
  await checkScreen(page, 'look-dialog', info, { fullPage: false })
  await dialog.getByRole('button', { name: 'تم' }).last().click()
  await checkScreen(page, 'home-christmas', info)

  // It stays after a reload.
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas')
  await expect(page.locator('.brand .brand__logo img')).toBeVisible()

  if (isMobile) return // the audience screen is for projectors
  const [display] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: /شاشة الجمهور/ }).click()])
  await display.setViewportSize({ width: 1280, height: 720 })
  await display.locator('.start').click()
  await expect(display.locator('html')).toHaveAttribute('data-theme', 'christmas')
  await expect(display.locator('.idle-hero__icon img')).toBeVisible()
  await expect(display.locator('.idle-hero__title')).toHaveText('دوري الأبطال')
  await checkScreen(display, 'display-christmas', info, { fullPage: false })

  // Back to the default look: the audience screen follows.
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  await dialog.getByRole('button', { name: 'الافتراضي' }).click()
  await dialog.getByRole('button', { name: 'إزالة الشعار' }).click()
  await expect(display.locator('html')).toHaveAttribute('data-theme', 'classic')
  await expect(display.locator('.idle-hero__icon img')).toHaveCount(0)
  await expect(display.locator('canvas.snow')).toHaveCount(0)
})
