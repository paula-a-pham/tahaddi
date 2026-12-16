import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { checkScreen, makeMatch } from './helpers.ts'

// Phones and tablets prepare and review matches; matches are played on a computer with a large screen.
test.skip(({ isMobile }) => !isMobile, 'phones and tablets only')

const NOTE = 'المباريات تُلعب من كمبيوتر متصل بشاشة كبيرة. من هذا الجهاز يمكنك تجهيز المباريات ومراجعة نتائجها.'
const PLAYED = fileURLToPath(new URL('./fixtures/played-match.json', import.meta.url))

test('small screen: no playing, no audience screen; editing and history still work', async ({ page }, info) => {
  await page.goto('/')
  await makeMatch(page)

  // Home: the note, no start button, no audience screen button; a ready match is edited from its card.
  await expect(page.getByText(NOTE)).toBeVisible()
  await expect(page.getByRole('button', { name: 'ابدأ المباراة' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /شاشة الجمهور/ })).toHaveCount(0)
  await checkScreen(page, 'home-small', info)
  await page.locator('.match--ready').getByRole('button', { name: 'تعديل' }).click()
  await expect(page).toHaveURL(/#\/editor\//)
  const id = decodeURIComponent(page.url().split('#/editor/')[1])

  // A saved link to the setup or control screen goes back home.
  await page.goto(`/#/setup/${encodeURIComponent(id)}`)
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByText(NOTE)).toBeVisible()
  await page.goto('/#/control')
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByRole('button', { name: 'انطلاق!' })).toHaveCount(0)

  // A played match (made on a computer, loaded from a file): its history opens.
  await page.locator('input[type="file"]').setInputFiles(PLAYED)
  await expect(page.getByText('تم تحميل 1 مباراة')).toBeVisible()
  await expect(page.locator('.match--played')).toHaveCount(1)
  await page.getByRole('button', { name: /عرض السجل/ }).click()
  await expect(page.locator('.h-result__title')).toContainText('الفائز: النسور')
  await page.locator('.h-team--0 .h-team__head').click()
  await checkScreen(page, 'history-small', info)

  // The audience screen, opened on this device, says where it works.
  await page.goto('/display.html')
  await expect(page.getByRole('heading', { name: 'شاشة الجمهور تعمل على كمبيوتر متصل بشاشة كبيرة.' })).toBeVisible()
  await checkScreen(page, 'display-small', info, { fullPage: false })
})
