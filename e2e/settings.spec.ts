import { expect, test } from '@playwright/test'
import { checkScreen, makeReadyMatch } from './helpers.ts'

test('settings: competition name, number of teams, times and points', async ({ page }, info) => {
  await page.goto('/')

  // This year's competition name, under the app name; it stays after a reload.
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  const dialog = page.getByRole('dialog', { name: 'الإعدادات' })
  await dialog.getByLabel('اسم المسابقة').fill('دوري القديسين 2026')
  await checkScreen(page, 'settings-dialog', info, { fullPage: false })
  await dialog.getByLabel('اسم المسابقة').press('Enter')
  await expect(dialog).toBeHidden()
  await expect(page.locator('.brand__text small')).toHaveText('دوري القديسين 2026')
  await page.reload()
  await expect(page.locator('.brand__text small')).toHaveText('دوري القديسين 2026')

  await makeReadyMatch(page)
  await page.getByRole('button', { name: 'تعديل' }).click()

  // 3 teams: 2 questions don't divide equally, and 6 tie-break questions are needed.
  await page.getByRole('group', { name: 'عدد الفرق' }).getByRole('button', { name: '3', exact: true }).click()
  await expect(page.getByRole('group', { name: 'عدد الفرق' }).getByRole('button', { name: '3', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const problems = page.locator('#problems')
  await expect(problems).toContainText('عدد الأسئلة (2) لا يناسب 3 فرق')
  await expect(problems).toContainText('المطلوب 6 على الأقل')
  await problems.getByRole('button', { name: /عدد الأسئلة \(2\)/ }).click()
  await expect(page.getByRole('group', { name: 'عدد الفرق' }).getByRole('button', { name: '3', exact: true })).toBeFocused()
  await checkScreen(page, 'editor-settings', info)
  await page.getByRole('group', { name: 'عدد الفرق' }).getByRole('button', { name: '2', exact: true }).click()
  await expect(problems).toBeEmpty()

  // Times are 15 to 120 seconds: a value out of range becomes the nearest one; a good one is kept.
  const time = page.getByLabel('وقت السؤال (ثانية)')
  await time.fill('0')
  await time.press('Enter')
  await expect(time).toHaveValue('15')
  await time.fill('500')
  await time.press('Enter')
  await expect(time).toHaveValue('120')
  await time.fill('45')
  await time.press('Enter')
  await expect(time).toHaveValue('45')
  const helpTime = page.getByLabel('وقت إضافي للمساعدة (ثانية)')
  await helpTime.fill('5')
  await helpTime.press('Enter')
  await expect(helpTime).toHaveValue('15')

  // The tie-break has its own time (15 to 120 seconds too) and points.
  await page.locator('.backup-toggle').click()
  const tieTime = page.getByLabel('وقت سؤال كسر التعادل (ثانية)')
  await expect(tieTime).toHaveValue('60')
  await tieTime.fill('200')
  await tieTime.press('Enter')
  await expect(tieTime).toHaveValue('120')
  await page.getByLabel('نقاط إجابة كسر التعادل').fill('3')
  await page.getByLabel('نقاط إجابة كسر التعادل').press('Enter')
  await expect(page.getByLabel('نقاط إجابة كسر التعادل')).toHaveValue('3')
  await page.locator('.editor-foot').getByRole('button', { name: 'حفظ المباراة' }).click()
  await expect(page.locator('.match__meta')).toContainText('45 ثانية لكل سؤال')
})
