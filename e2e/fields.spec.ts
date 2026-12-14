import { expect, test } from '@playwright/test'

test('empty fields are right to left; typed English goes left to right', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  const field = page.getByRole('dialog').getByLabel('اسم المسابقة')
  await expect(field).toHaveValue('')
  await expect(field).toHaveCSS('direction', 'rtl')
  await field.fill('Champions League')
  await expect(field).toHaveCSS('direction', 'ltr')

  // The editor's question field too.
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  await page.locator('.add-row--main').getByRole('button', { name: 'مقالي' }).click()
  const text = page.getByPlaceholder('اكتب السؤال هنا…')
  await expect(text).toHaveCSS('direction', 'rtl')
})
