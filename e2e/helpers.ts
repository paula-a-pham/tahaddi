import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, type TestInfo } from '@playwright/test'

/** No sideways scrolling, no accessibility problems, and a screenshot to look at (in screenshots/<size>/). */
export async function checkScreen(page: Page, name: string, info: TestInfo, { fullPage = true } = {}) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0)
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])
  if (fullPage) await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `screenshots/${info.project.name}/${name}.png`, fullPage })
}

/** Add a true/false question to a section with this text and answer. */
export async function addTrueFalse(page: Page, section: 'main' | 'backup', text: string, answer: 'صح' | 'خطأ' = 'صح') {
  await page.locator(`.add-row--${section}`).getByRole('button', { name: 'صح / خطأ' }).click()
  const open = page.locator('.q-item.is-open')
  await open.getByPlaceholder('اكتب السؤال هنا…').fill(text)
  await open.locator('.pill', { hasText: answer }).click()
}

/** A new match with 2 questions and 4 tie-break questions, saved as ready. */
export async function makeReadyMatch(page: Page) {
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  await addTrueFalse(page, 'main', 'الشمس نجم')
  await addTrueFalse(page, 'main', 'القمر كوكب', 'خطأ')
  await page.locator('.backup-toggle').click()
  for (let i = 1; i <= 4; i++) await addTrueFalse(page, 'backup', `سؤال احتياطي ${i}`)
  await page.locator('.editor-foot').getByRole('button', { name: 'حفظ المباراة' }).click()
  await expect(page.getByText('تم حفظ المباراة وأصبحت جاهزة للبدء ✓')).toBeVisible()
}
