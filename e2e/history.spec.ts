import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { checkScreen, confirmYes, makeMatch, startMatch } from './helpers.ts'

// Matches are played on a computer with a large screen; phones and tablets are checked in small-screen.spec.ts.
test.skip(({ isMobile }) => isMobile, 'matches are played on a large screen')

test('history of a played match, copying it, and moving matches with files', async ({ page }, info) => {
  await page.goto('/')
  await makeMatch(page)
  await startMatch(page, ['النسور', 'Lions'])

  // Team 1: correct with a help; team 2: wrong; then a score fixed by hand.
  await page.locator('.tile').first().click()
  await page.getByRole('button', { name: /البحث/ }).click()
  await page.locator('.answer-btn', { hasText: 'صح' }).click()
  await expect(page.locator('.result--good')).toBeVisible({ timeout: 6000 })
  await page.keyboard.press('Enter')
  await page.locator('.tile').nth(1).click()
  await page.locator('.answer-btn', { hasText: 'خطأ' }).click()
  await expect(page.locator('.result--bad')).toBeVisible({ timeout: 6000 })
  await page.locator('.team--0').getByRole('button', { name: /\+1/ }).click()
  await page.getByRole('button', { name: /متابعة/ }).click()
  await expect(page.locator('.result--win')).toBeVisible()
  await page.getByRole('button', { name: 'إغلاق والعودة للمباريات' }).click()

  // History: one panel per team, closed at first.
  await page.getByRole('button', { name: /عرض السجل/ }).click()
  await expect(page).toHaveURL(/#\/history\//)
  await expect(page.locator('.h-result__title')).toContainText('الفائز: النسور')
  await page.locator('.h-team--0 .h-team__head').click()
  await page.locator('.h-team--1 .h-team__head').click()
  await expect(page.locator('.h-team--0 .h-item--good')).toContainText('البحث')
  await expect(page.locator('.h-team--1 .h-item--bad')).toContainText('إجابة الفريق')
  await expect(page.locator('.h-team--0 .h-item--adjust')).toContainText('+1')
  await checkScreen(page, 'history', info)

  // Save a backup file of everything.
  const [backup] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /رجوع/ }).click().then(() => page.getByRole('button', { name: 'حفظ نسخة احتياطية' }).click())])
  const file = info.outputPath('backup.json')
  await backup.saveAs(file)
  expect(JSON.parse(await readFile(file, 'utf8'))).toMatchObject({ app: 'quiz-competition', version: 3, matches: [{ number: 1 }] })

  // A played match is locked: copying makes an editable draft.
  await page.getByRole('button', { name: /عرض السجل/ }).click()
  await page.getByRole('button', { name: /نسخ للتعديل/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'المباراة رقم 2' })).toBeVisible()
  await page.getByRole('button', { name: /رجوع/ }).click()
  await expect(page.locator('.match')).toHaveCount(3) // new-match button + 2 cards

  // Delete both, then load them back from the file.
  await page.getByRole('button', { name: 'حذف' }).first().click()
  await confirmYes(page)
  await page.getByRole('button', { name: 'حذف' }).first().click()
  await confirmYes(page)
  await expect(page.getByText('جهّز أول مباراة')).toBeVisible()
  await page.locator('input[type="file"]').setInputFiles(file)
  await expect(page.getByText('تم تحميل 1 مباراة')).toBeVisible()
  await expect(page.locator('.match--played')).toHaveCount(1)
  await checkScreen(page, 'home-played', info)

  // Loading the same file again asks: add it as a new match (chosen at first), or replace the one in the app.
  await page.locator('input[type="file"]').setInputFiles(file)
  const ask = page.getByRole('dialog', { name: 'هذه المباراة موجودة في التطبيق' })
  await expect(ask.getByRole('radio', { name: 'إضافة كمباراة جديدة' })).toHaveAttribute('aria-checked', 'true')
  await checkScreen(page, 'import-exists', info, { fullPage: false })
  await ask.getByRole('button', { name: 'تحميل المحدد' }).click()
  await expect(page.locator('.match--played')).toHaveCount(2)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['المباراة رقم 1', 'المباراة رقم 2'])

  await page.locator('input[type="file"]').setInputFiles(file)
  await ask.getByRole('radio', { name: 'استبدال الموجودة' }).click()
  await ask.getByRole('button', { name: 'تحميل المحدد' }).click()
  await expect(page.locator('.match--played')).toHaveCount(2)
})
