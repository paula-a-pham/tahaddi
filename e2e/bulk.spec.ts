import { readFile } from 'node:fs/promises'
import { expect, test, type Locator } from '@playwright/test'
import { addTrueFalse, checkScreen, confirmYes, makeReadyMatch, savedMatches } from './helpers.ts'

/** The bar stays in view at the top of the screen, under the app's top bar, after scrolling. */
async function expectUnderTopBar(bar: Locator) {
  const box = await bar.boundingBox()
  expect(box!.y).toBeGreaterThanOrEqual(64)
  expect(box!.y).toBeLessThan(300)
}

test('matches: choose many, then copy, download or delete them at once', async ({ page }, info) => {
  await page.goto('/')
  await makeReadyMatch(page)
  await page.getByRole('button', { name: 'نسخ', exact: true }).click()
  await page.getByRole('button', { name: 'نسخ', exact: true }).first().click()
  const titles = page.getByRole('heading', { level: 2 })
  await expect(titles).toHaveCount(3)

  // Choosing: the new-match card and each card's buttons hide; a click anywhere on a card ticks it.
  await page.getByRole('button', { name: 'تحديد', exact: true }).click()
  const bar = page.getByRole('group', { name: 'تحديد' })
  await expect(page.locator('.match--new')).toHaveCount(0)
  await expect(page.locator('.match__actions')).toHaveCount(0)
  await expect(bar.getByText('المحدد: 0')).toBeVisible()
  await expect(bar.getByRole('button', { name: 'حذف' })).toBeDisabled()
  await titles.nth(0).click()
  await page.getByRole('checkbox', { name: 'تحديد المباراة — المباراة رقم 3' }).check()
  await expect(bar.getByText('المحدد: 2')).toBeVisible()
  await expect(page.locator('.toast.show')).toHaveCount(0)
  await titles.nth(2).evaluate((el) => el.scrollIntoView({ block: 'end' }))
  await expectUnderTopBar(bar)
  await checkScreen(page, 'home-select', info, { fullPage: false })

  // Download: one file with the two chosen matches; choosing ends.
  const file = page.waitForEvent('download')
  await bar.getByRole('button', { name: 'تنزيل كملف' }).click()
  const download = await file
  expect(download.suggestedFilename()).toMatch(/^matches-\d{4}-\d{2}-\d{2}\.json$/)
  const data = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(data.matches.map((m: { number: number }) => m.number)).toEqual([1, 3])
  await expect(bar).toBeHidden()

  // Select all, then none, then copy two.
  await page.getByRole('button', { name: 'تحديد', exact: true }).click()
  await bar.getByRole('checkbox', { name: 'تحديد الكل' }).check()
  await expect(bar.getByText('المحدد: 3')).toBeVisible()
  await bar.getByRole('checkbox', { name: 'تحديد الكل' }).uncheck()
  await expect(bar.getByText('المحدد: 0')).toBeVisible()
  await titles.nth(1).click()
  await titles.nth(2).click()
  await bar.getByRole('button', { name: 'نسخ' }).click()
  await expect(titles).toHaveCount(5)
  await expect(page.locator('.match--draft')).toHaveCount(4)

  // Delete all: one question first, then all are gone from the device.
  await page.getByRole('button', { name: 'تحديد', exact: true }).click()
  await bar.getByRole('checkbox', { name: 'تحديد الكل' }).check()
  await bar.getByRole('button', { name: 'حذف' }).click()
  await expect(page.locator('.modal--confirm')).toContainText('ستُحذف المباريات المحددة (5)')
  await confirmYes(page)
  await expect(titles).toHaveCount(0)
  await expect(page.locator('.match--new')).toBeVisible()
  await expect.poll(() => savedMatches(page)).toBe(0)
})

test('editor: choose many questions, then delete them at once', async ({ page }, info) => {
  await page.goto('/')
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  for (let i = 1; i <= 4; i++) await addTrueFalse(page, 'main', `سؤال ${i}`)
  const main = page.locator('.q-list[data-pool="main"]')

  // Choosing: the open question closes, rows become checkboxes, adding hides; the bar takes its place.
  await page.locator('.q-tools').first().getByRole('button', { name: 'تحديد' }).click()
  await expect(page.locator('.q-item.is-open')).toHaveCount(0)
  await expect(page.locator('.add-row--main')).toHaveCount(0)
  await expect(main.locator('.q-delete')).toHaveCount(0)
  const bar = page.getByRole('group', { name: 'تحديد' })
  await main.getByText('سؤال 1').click()
  await main.getByRole('checkbox', { name: 'تحديد السؤال — سؤال 3' }).check()
  await expect(bar.getByText('المحدد: 2')).toBeVisible()
  // the screen as it is: the bar stays at the top while the list scrolls
  await expect(page.locator('.toast.show')).toHaveCount(0)
  await main.locator('.q-item').nth(3).evaluate((el) => el.scrollIntoView({ block: 'end' }))
  await expectUnderTopBar(bar)
  await checkScreen(page, 'editor-select', info, { fullPage: false })

  // Cancel keeps everything.
  await bar.getByRole('button', { name: 'إلغاء' }).click()
  await expect(main.locator('.q-item')).toHaveCount(4)
  await expect(page.locator('.add-row--main')).toBeVisible()

  // Delete two: one question first.
  await page.locator('.q-tools').first().getByRole('button', { name: 'تحديد' }).click()
  await main.getByText('سؤال 1').click()
  await main.getByText('سؤال 3').click()
  await bar.getByRole('button', { name: 'حذف' }).click()
  await expect(page.locator('.modal--confirm')).toContainText('ستُحذف الأسئلة المحددة (2)')
  await confirmYes(page)
  await expect(main.locator('.q-preview')).toHaveText(['سؤال 2', 'سؤال 4'])
  await expect(bar).toBeHidden()

  // Tie-break questions: select all, delete.
  await page.locator('.backup-toggle').click()
  await addTrueFalse(page, 'backup', 'احتياطي 1')
  await addTrueFalse(page, 'backup', 'احتياطي 2')
  await page.locator('.card--backup .q-tools').getByRole('button', { name: 'تحديد' }).click()
  await bar.getByRole('checkbox', { name: 'تحديد الكل' }).check()
  await expect(bar.getByText('المحدد: 2')).toBeVisible()
  await bar.getByRole('button', { name: 'حذف' }).click()
  await confirmYes(page)
  await expect(page.locator('.q-list[data-pool="backup"]')).toHaveCount(0)
  await expect(main.locator('.q-item')).toHaveCount(2)
})
