import { expect, test } from '@playwright/test'
import { checkScreen, makeReadyMatch, savedMatches } from './helpers.ts'

test('matches list: Arabic, right to left; matches stay after a reload; an empty new match is not kept', async ({ page }, info) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page).toHaveTitle(/تحدّي/)
  await expect(page.getByText('جهّز أول مباراة')).toBeVisible()
  await expect(page.getByRole('contentinfo')).toHaveText('© 2026 St. Mary Shoubra. All rights reserved.Source code © 2026 Paula Ashraf')
  // With nothing on the page, the footer still sits at the bottom of the screen.
  const footerBottom = await page.getByRole('contentinfo').evaluate((el) => el.getBoundingClientRect().bottom)
  expect(Math.round(footerBottom)).toBe(page.viewportSize()!.height)
  await checkScreen(page, 'home-empty', info)

  // A new match opens the editor; leaving it empty doesn't keep it.
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  await expect(page).toHaveURL(/#\/editor\//)
  await page.getByRole('button', { name: /رجوع/ }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(0)

  await makeReadyMatch(page)
  await page.getByRole('button', { name: 'نسخ', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['المباراة رقم 1', 'المباراة رقم 2'])
  await expect(page.locator('.match--ready')).toHaveCount(1)
  await expect(page.locator('.match--draft')).toHaveCount(1)

  await expect.poll(() => savedMatches(page)).toBe(2)
  await page.reload()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(2)
  await checkScreen(page, 'home', info)
})
