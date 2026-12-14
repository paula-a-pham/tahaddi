import { expect, test } from '@playwright/test'
test('settings dialog fits a short screen without scrolling the page', async ({ page }, info) => {
  // A laptop screen with the browser's bars: the tallest dialog (settings with a logo) must still fit.
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 735 })
  await page.goto('/')
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d')!.fillRect(0, 0, 64, 64); return c.toDataURL('image/png').split(',')[1] })
  await page.getByRole('dialog').locator('input[type="file"]').setInputFiles({ name: 'l.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await expect(page.getByRole('button', { name: 'إزالة الشعار' })).toBeVisible()
  const m = await page.evaluate(() => { const o = document.querySelector('.modal')!; const b = document.querySelector('.modal__box')!; return { overlay: o.scrollHeight - o.clientHeight, box: b.scrollHeight - b.clientHeight, body: getComputedStyle(document.body).overflow } })
  expect(m.overlay).toBeLessThanOrEqual(0)
  expect(m.body).toBe('hidden')
  await page.screenshot({ path: `screenshots/${info.project.name}/dialog-short-screen.png` })
})
