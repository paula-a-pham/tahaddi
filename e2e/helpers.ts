import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, type TestInfo } from '@playwright/test'

/** No sideways scrolling, no accessibility problems, and a screenshot to look at (in screenshots/<size>/). */
export async function checkScreen(page: Page, name: string, info: TestInfo, { fullPage = true } = {}) {
  // Check the finished look: entrance animations would be caught half-faded.
  await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' })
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
  await page.locator('.editor-bar').getByRole('button', { name: 'حفظ المباراة' }).click()
  await expect(page.getByText('تم حفظ المباراة وأصبحت جاهزة للبدء ✓')).toBeVisible()
}

/** A ready match with this many teams, true/false questions ("سؤال N", answer صح), and a question time. */
/** Answer "yes" in the app's yes/no popup (its red button). */
export async function confirmYes(page: Page) {
  const ask = page.locator('.modal--confirm')
  await ask.locator('.modal__foot .btn--bad').click()
  await expect(ask).toBeHidden()
}

export async function makeMatch(page: Page, { teams = 2, main = 2, backup = 4, time = 60 } = {}) {
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  if (teams !== 2) await page.getByRole('group', { name: 'عدد الفرق' }).getByRole('button', { name: String(teams), exact: true }).click()
  if (time !== 60) {
    await page.getByLabel('وقت السؤال (ثانية)').fill(String(time))
    await page.getByLabel('وقت السؤال (ثانية)').press('Enter')
  }
  for (let i = 1; i <= main; i++) await addTrueFalse(page, 'main', `سؤال ${i}`)
  await page.locator('.backup-toggle').click()
  for (let i = 1; i <= backup; i++) await addTrueFalse(page, 'backup', `احتياطي ${i}`)
  await page.locator('.editor-bar').getByRole('button', { name: 'حفظ المباراة' }).click()
  await expect(page.getByText('تم حفظ المباراة وأصبحت جاهزة للبدء ✓')).toBeVisible()
}

/** From the home screen: start the last ready match with these team names. */
export async function startMatch(page: Page, names: string[]) {
  await page.getByRole('button', { name: 'ابدأ المباراة' }).last().click()
  for (const [i, name] of names.entries()) await page.getByPlaceholder('اسم الفريق').nth(i).fill(name)
  await page.getByRole('button', { name: 'انطلاق!' }).click()
  await expect(page).toHaveURL(/#\/control/)
}

/** How many matches are saved on the device (read straight from the browser's database). */
export const savedMatches = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const req = indexedDB.open('tahaddi')
        req.onsuccess = () => {
          const count = req.result.transaction('matches').objectStore('matches').count()
          count.onsuccess = () => resolve(count.result)
        }
      }),
  )
