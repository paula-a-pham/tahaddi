import { expect, test } from '@playwright/test'
import { checkScreen, makeReadyMatch } from './helpers.ts'

test('settings: competition name, number of teams, times and points', async ({ page }, info) => {
  await page.goto('/')

  // This year's competition name, under the app name; it stays after a reload.
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  const dialog = page.getByRole('dialog', { name: 'الإعدادات' })
  await dialog.getByLabel('اسم مسابقة هذا العام').fill('دوري القديسين 2026')
  await checkScreen(page, 'settings-dialog', info, { fullPage: false })
  await dialog.getByLabel('اسم مسابقة هذا العام').press('Enter')
  await expect(dialog).toBeHidden()
  await expect(page.locator('.brand__text small')).toHaveText('دوري القديسين 2026')
  await page.reload()
  await expect(page.locator('.brand__text small')).toHaveText('دوري القديسين 2026')

  await makeReadyMatch(page)
  await page.getByRole('button', { name: 'تعديل' }).click()

  // 3 teams: 2 questions don't divide equally, and 6 tie-break questions are needed.
  await page.getByRole('button', { name: '3 فرق', exact: true }).click()
  await expect(page.getByRole('button', { name: '3 فرق', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const problems = page.locator('#problems')
  await expect(problems).toContainText('عدد الأسئلة (2) لا يناسب 3 فرق')
  await expect(problems).toContainText('المطلوب 6 على الأقل')
  await problems.getByRole('button', { name: /عدد الأسئلة \(2\)/ }).click()
  await expect(page.getByRole('button', { name: '3 فرق', exact: true })).toBeFocused()
  await checkScreen(page, 'editor-settings', info)
  await page.getByRole('button', { name: 'فريقان', exact: true }).click()
  await expect(problems).toBeEmpty()

  // Times and points: a value out of range goes back; a good one is kept.
  const time = page.getByLabel('وقت السؤال (ثانية)')
  await time.fill('0')
  await time.press('Enter')
  await expect(time).toHaveValue('60')
  await time.fill('45')
  await time.press('Enter')
  await expect(time).toHaveValue('45')
  await page.locator('.editor-foot').getByRole('button', { name: 'حفظ المباراة' }).click()
  await expect(page.locator('.match__meta')).toContainText('45 ثانية لكل سؤال')
})
