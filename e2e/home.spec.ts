import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('home fits the screen, has no accessibility problems, and is saved as a screenshot', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tahaddi')

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0)

  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])

  await page.screenshot({ path: `screenshots/${testInfo.project.name}/home.png`, fullPage: true })
})
