import { expect, test } from '@playwright/test'

test('installable, and works without internet after the first visit', async ({ page, context, isMobile }) => {
  await page.goto('/')
  await expect(page.getByText('التطبيق جاهز للعمل بدون إنترنت على هذا الجهاز.')).toBeVisible({ timeout: 15000 })

  // The install file: Arabic, right to left, with the icons.
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href
    return (await fetch(href)).json()
  })
  expect(manifest).toMatchObject({ name: 'تحدّي', lang: 'ar', dir: 'rtl', display: 'standalone' })
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512', '512x512'])

  // Offline: the app opens, and a match can be made and kept.
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: /مباراة جديدة/ })).toBeVisible()
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  await page.locator('.add-row--main').getByRole('button', { name: 'مقالي' }).click()
  await page.getByPlaceholder('اكتب السؤال هنا…').fill('سؤال بدون إنترنت')
  await page.getByRole('button', { name: /رجوع/ }).click()
  await expect(page.locator('.match--draft')).toHaveCount(1)

  // The guide shows how to install (the settings have the install button only where the browser offers it).
  await page.getByRole('button', { name: 'دليل الاستخدام' }).click()
  await expect(page.getByRole('dialog').getByText(/^تثبيت التطبيق: /)).toBeAttached()
  await page.keyboard.press('Escape')

  // The audience screen opens offline too.
  if (!isMobile) {
    const display = await context.newPage()
    await display.goto('/display.html')
    await expect(display.getByText('اضغط في أي مكان للبدء')).toBeVisible()
  }
  await context.setOffline(false)
})
