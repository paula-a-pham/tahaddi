import { expect, test, type Page } from '@playwright/test'
import { checkScreen, makeMatch } from './helpers.ts'

// The audience screen is for a projector or TV: it's checked at 16:9 and 4:3.
test.skip(({ isMobile }) => isMobile, 'the audience screen is for projectors and TVs')

async function shot(display: Page, name: string, info: Parameters<typeof checkScreen>[2]) {
  await checkScreen(display, name, info, { fullPage: false })
  await display.setViewportSize({ width: 1024, height: 768 })
  await display.screenshot({ path: `screenshots/${info.project.name}/${name}-4x3.png` })
  await display.setViewportSize({ width: 1280, height: 720 })
}

test('audience screen: follows the match, hides the answer until the result, and shows the results board', async ({ page }, info) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'الإعدادات' }).click()
  await page.getByLabel('اسم المسابقة').fill('دوري القديسين 2026')
  await page.getByRole('dialog').getByRole('button', { name: 'تم' }).click()
  await makeMatch(page, { main: 2 })
  await page.getByRole('button', { name: 'ابدأ المباراة' }).click()
  await page.getByPlaceholder('اسم الفريق').first().fill('النسور')
  await page.getByPlaceholder('اسم الفريق').nth(1).fill('Lions')

  // Starting the match opens the audience screen; one click there turns on its sound.
  const [display] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'انطلاق!' }).click()])
  await display.setViewportSize({ width: 1280, height: 720 })
  await expect(display.getByText('اضغط في أي مكان للبدء')).toBeVisible()
  await display.locator('.start').click()
  await expect(page.locator('.display-btn--on')).toBeVisible({ timeout: 5000 })

  await expect(display.locator('.d-prompt')).toContainText('النسور')
  await expect(display.locator('.d-brand__name')).toHaveText('دوري القديسين 2026')
  await shot(display, 'display-board', info)

  await page.locator('.tile').first().click()
  await expect(display.locator('.d-q__text')).toHaveText('سؤال 1')
  await expect(display.locator('.d-choice')).toHaveCount(2)
  await page.getByRole('button', { name: /تشغيل الوقت/ }).click()
  await shot(display, 'display-question', info)

  await page.locator('.answer-btn', { hasText: 'صح' }).click()
  await expect(display.locator('.d-countdown')).toBeVisible()
  await expect(display.locator('.d-choice.is-correct')).toHaveCount(0)
  await expect(display.locator('.d-verdict.is-good')).toBeVisible({ timeout: 6000 })
  await expect(display.locator('.d-choice.is-correct')).toHaveText('صح')
  await expect(display.locator('.d-team--0 .d-team__score')).toHaveText('2')
  await shot(display, 'display-result', info)

  await page.getByRole('button', { name: /متابعة/ }).click()
  await page.locator('.tile').nth(1).click()
  await page.locator('.answer-btn', { hasText: 'خطأ' }).click()
  await expect(page.locator('.result--bad')).toBeVisible({ timeout: 6000 })
  await page.getByRole('button', { name: /متابعة/ }).click()
  await expect(display.locator('.d-win__name')).toHaveText('النسور')
  await shot(display, 'display-finished', info)

  // Closing the match: the audience screen shows the results board.
  await page.getByRole('button', { name: 'إغلاق والعودة للمباريات' }).click()
  await expect(display.locator('.r-row')).toHaveCount(1)
  await expect(display.locator('.idle-hero__title')).toHaveText('دوري القديسين 2026')
  await shot(display, 'display-idle', info)
})
