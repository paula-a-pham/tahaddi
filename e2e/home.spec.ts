import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { TEXTS } from '../src/shared/texts/index.ts'

test('home is Arabic and right to left, fits the screen, has no accessibility problems, and is saved as a screenshot', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page).toHaveTitle(TEXTS.appName)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(TEXTS.appName)
  await expect(page.getByText(TEXTS.tagline)).toBeVisible()

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0)

  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])

  await page.screenshot({ path: `screenshots/${testInfo.project.name}/home.png`, fullPage: true })
})
