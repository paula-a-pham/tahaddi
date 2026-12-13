import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** No sideways scrolling, no accessibility problems, and a screenshot to look at. */
async function checkScreen(page: Page, name: string, project: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0)
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])
  await page.screenshot({ path: `screenshots/${project}/${name}.png`, fullPage: true })
}

test('matches list: Arabic, right to left, makes matches that stay after a reload', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page).toHaveTitle(/تحدّي/)
  await expect(page.getByText('جهّز أول مباراة')).toBeVisible()
  await checkScreen(page, 'home-empty', testInfo.project.name)

  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  await page.getByRole('button', { name: 'نسخ' }).first().click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['المباراة رقم 1', 'المباراة رقم 2', 'المباراة رقم 3'])

  await page.reload()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(3)
  await checkScreen(page, 'home', testInfo.project.name)
})
