import { expect, test, type Page } from '@playwright/test'
import { checkScreen } from './helpers.ts'

// Matches are played on a computer with a large screen.
test.skip(({ isMobile }) => isMobile, 'matches are played on a large screen')

/** Add a multiple choice question with 4 choices; the right one is `answer` (0 = أ). */
async function addMcq(page: Page, text: string, answer: number) {
  await page.locator('.add-row--main').getByRole('button', { name: 'اختيار من متعدد' }).click()
  const open = page.locator('.q-item.is-open')
  await open.getByPlaceholder('اكتب السؤال هنا…').fill(text)
  for (const [i, c] of ['الأول', 'الثاني', 'الثالث', 'الرابع'].entries()) await open.locator('.choice-row').nth(i).locator('input[type="text"]').fill(c)
  await open.locator('.choice-radio').nth(answer).click()
}

test('no tie-break questions; "remove 2 wrong answers"; a tie stays a draw', async ({ page }, info) => {
  await page.goto('/')
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  const helps = page.getByRole('group', { name: 'وسائل المساعدة' })
  await helps.getByRole('button', { name: 'حذف إجابتين' }).click()
  await addMcq(page, 'السؤال الأول', 2)
  await addMcq(page, 'السؤال الثاني', 0)

  // No tie-break questions at all: nothing is missing, and the match saves.
  await expect(page.locator('#problems')).toBeEmpty()
  await page.locator('.editor-foot').getByRole('button', { name: 'حفظ المباراة' }).click()
  await expect(page.getByText('تم حفظ المباراة وأصبحت جاهزة للبدء ✓')).toBeVisible()

  await page.getByRole('button', { name: 'ابدأ المباراة' }).click()
  const [display] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'انطلاق!' }).click()])
  await display.setViewportSize({ width: 1280, height: 720 })
  await display.locator('.start').click()

  // Team 1 removes 2 wrong answers: the right one (ج) stays.
  await page.locator('.tile').first().click()
  await page.getByRole('button', { name: /حذف إجابتين/ }).click()
  await expect(page.getByRole('button', { name: /حذف إجابتين/ })).toBeDisabled()
  const removed = page.locator('.answer-btn.is-removed')
  await expect(removed).toHaveCount(2)
  await expect(removed.filter({ hasText: 'الثالث' })).toHaveCount(0)
  await expect(display.locator('.d-choice.is-removed')).toHaveCount(2)
  await checkScreen(page, 'question-remove-two', info)
  await checkScreen(display, 'display-remove-two', info, { fullPage: false })
  await page.locator('.answer-btn:not(.is-removed):not(.is-key)').click() // the wrong answer that is left
  await expect(page.locator('.result--bad')).toBeVisible({ timeout: 6000 })
  await page.getByRole('button', { name: /متابعة/ }).click()

  // Team 2 answers wrong too: 0–0, and with no tie-break questions the match ends as a draw.
  await page.locator('.tile').nth(1).click()
  await page.locator('.answer-btn').filter({ hasText: 'الثاني' }).click()
  await expect(page.locator('.result--bad')).toBeVisible({ timeout: 6000 })
  await page.getByRole('button', { name: /متابعة/ }).click()
  await expect(page.getByRole('button', { name: 'إغلاق والعودة للمباريات' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'بدء كسر التعادل' })).toHaveCount(0)
  await expect(page.getByText('تعادل', { exact: true }).first()).toBeVisible()
})
