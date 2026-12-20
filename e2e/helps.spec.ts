import { expect, test } from '@playwright/test'
import { addTrueFalse, checkScreen, startMatch } from './helpers.ts'

// Matches are played on a computer with a large screen; phones and tablets are checked in small-screen.spec.ts.
test.skip(({ isMobile }) => isMobile, 'matches are played on a large screen')

test('helps: each match chooses from the helps; teams use them; the audience screen and history show them', async ({ page }, info) => {
  await page.goto('/')
  await page.getByRole('button', { name: /مباراة جديدة/ }).click()

  // A new match has the two old helps; take "call a friend" off, put "hint" and "extra time" on.
  const helps = page.getByRole('group', { name: 'وسائل المساعدة' })
  await expect(helps.getByRole('button', { pressed: true })).toHaveText(['استشارة صديق', 'البحث'])
  await helps.getByRole('button', { name: 'استشارة صديق' }).click()
  await helps.getByRole('button', { name: 'تلميح' }).click()
  await helps.getByRole('button', { name: 'وقت إضافي' }).click()
  await expect(helps.getByRole('button', { pressed: true })).toHaveText(['البحث', 'تلميح', 'وقت إضافي'])

  for (let i = 1; i <= 2; i++) await addTrueFalse(page, 'main', `سؤال ${i}`)
  await page.locator('.backup-toggle').click()
  for (let i = 1; i <= 4; i++) await addTrueFalse(page, 'backup', `احتياطي ${i}`)
  await checkScreen(page, 'editor-helps', info)
  await page.locator('.editor-bar').getByRole('button', { name: 'حفظ المباراة' }).click()

  // The organizer sees the match's 3 helps; one is used.
  await startMatch(page, ['النسور', 'Lions'])
  await expect(page.locator('.team--0 .help-chip')).toHaveCount(3)
  await page.locator('.tile').first().click()
  await expect(page.getByRole('button', { name: /وقت إضافي/ })).toBeEnabled()
  await page.getByRole('button', { name: /تلميح/ }).click()
  await expect(page.getByRole('button', { name: /تلميح/ })).toBeDisabled()
  // One help per question: the others wait for the team's next question.
  await expect(page.getByRole('button', { name: /وقت إضافي/ })).toBeDisabled()
  await checkScreen(page, 'question-helps', info)
  await page.locator('.answer-btn', { hasText: 'صح' }).click()
  await expect(page.locator('.result--good')).toBeVisible({ timeout: 6000 })

  // Starting the match opened the audience screen.
  const display = page.context().pages().find((p) => p.url().includes('display.html'))!
  await display.setViewportSize({ width: 1280, height: 720 })
  await display.locator('.start').click()
  await expect(display.locator('.d-team--0 .d-help')).toHaveText(['البحث', 'تلميح', 'وقت إضافي'])
  await expect(display.locator('.d-team--0 .d-help.is-used')).toHaveText('تلميح')
  await checkScreen(display, 'display-helps', info, { fullPage: false })

  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'إنهاء المباراة' }).click()
  await page.getByRole('button', { name: 'إغلاق والعودة للمباريات' }).click()
  await page.getByRole('button', { name: /عرض السجل/ }).click()
  await page.locator('.h-team--0 .h-team__head').click()
  await expect(page.locator('.h-team--0 .h-help')).toHaveText('تلميح')
})
