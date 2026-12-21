import { expect, test } from '@playwright/test'
import { checkScreen, makeMatch, startMatch } from './helpers.ts'

// Matches are played on a computer with a large screen; phones and tablets are checked in small-screen.spec.ts.
test.skip(({ isMobile }) => isMobile, 'matches are played on a large screen')

test('game: two teams play a match to the end', async ({ page }, info) => {
  await page.goto('/')
  await makeMatch(page)
  await page.getByRole('button', { name: 'ابدأ المباراة' }).click()
  await checkScreen(page, 'setup', info)
  await page.getByPlaceholder('اسم الفريق').first().fill('النسور')
  await page.getByPlaceholder('اسم الفريق').nth(1).fill('Lions')
  await page.getByRole('button', { name: 'انطلاق!' }).click()

  // Board: team 1 picks question 1.
  await expect(page.locator('.stage__hint')).toContainText('النسور')
  await checkScreen(page, 'board', info)
  await page.locator('.tile').first().click()

  // Question: the timer waits until it's started; a help adds time.
  await expect(page.locator('.timer')).toHaveText('1:00')
  await page.getByRole('button', { name: /تشغيل الوقت/ }).click()
  await page.getByRole('button', { name: /استشارة صديق/ }).click()
  await expect(page.locator('.badge--gold')).toHaveText('1 نقطة')
  await checkScreen(page, 'question', info)
  await page.locator('.answer-btn', { hasText: 'صح' }).click()
  await expect(page.locator('.reveal__num')).toBeVisible()
  await expect(page.locator('.result--good')).toBeVisible({ timeout: 6000 })
  await expect(page.locator('.team--0 .team__score')).toHaveText('1')
  await checkScreen(page, 'result', info)
  await page.keyboard.press('Enter')

  // Team 2 answers wrong.
  await expect(page.locator('.stage__hint')).toContainText('Lions')
  await page.locator('.tile').nth(1).click()
  await page.locator('.answer-btn', { hasText: 'خطأ' }).click()
  await expect(page.locator('.result--bad')).toBeVisible({ timeout: 6000 })
  await page.getByRole('button', { name: /متابعة/ }).click()

  await expect(page.locator('.result--win')).toContainText('مبروك! النسور')
  await checkScreen(page, 'finished', info)

  // After the end, + and − still fix the scores, and the winner follows them.
  const lions = page.locator('.team--1')
  await lions.getByRole('button', { name: /\+1/ }).click()
  await lions.getByRole('button', { name: /\+1/ }).click()
  await expect(lions.locator('.team__score')).toHaveText('2')
  await expect(page.locator('.result--win')).toContainText('مبروك! Lions')
  await page.getByRole('button', { name: 'إغلاق والعودة للمباريات' }).click()
  await expect(page.locator('.match--played')).toHaveCount(1)
  await expect(page.locator('.match--played .mini__row.is-winner')).toContainText('Lions')
})

test('game: four teams, a timeout, fixing a score, and coming back after a reload', async ({ page }, info) => {
  await page.clock.install() // so the 15-second question can time out without waiting
  await page.goto('/')
  await makeMatch(page, { teams: 4, main: 4, backup: 8, time: 15 })
  await startMatch(page, ['الفريق الأحمر صاحب الاسم الطويل جداً', 'الأزرق', 'الأخضر', 'البنفسجي'])
  await expect(page.locator('.scoreboard--4 .team')).toHaveCount(4)
  await checkScreen(page, 'board-4', info)

  await page.locator('.tile').first().click()
  await page.keyboard.press('Space')
  await page.clock.fastForward(16_000)
  await expect(page.getByText('انتهى الوقت!')).toBeVisible({ timeout: 4000 })
  await page.getByRole('button', { name: /عرض الإجابة/ }).click()
  await expect(page.locator('.result--bad')).toContainText('الإجابة الصحيحة: صح')

  await page.locator('.team--2').getByRole('button', { name: /\+1/ }).click()
  await expect(page.locator('.team--2 .team__score')).toHaveText('1')

  await page.reload()
  await expect(page.locator('.result--bad')).toBeVisible()
  await page.getByRole('button', { name: /المباريات/ }).click()
  await expect(page.getByText('مباراة جارية الآن: المباراة رقم 1')).toBeVisible()
  await checkScreen(page, 'home-running', info)
  await page.getByRole('button', { name: /العودة للمباراة/ }).click()
  await page.getByRole('button', { name: 'إنهاء المباراة' }).click()
})

test('game: six teams, from the names to the audience screen', async ({ page }, info) => {
  await page.goto('/')
  await makeMatch(page, { teams: 6, main: 6, backup: 0 })
  await page.getByRole('button', { name: 'ابدأ المباراة' }).click()
  await expect(page.getByPlaceholder('اسم الفريق')).toHaveCount(6)
  await expect(page.getByText('الفريق السادس')).toBeVisible()
  await checkScreen(page, 'setup-6', info)
  const names = ['النسور', 'الأسود', 'الصقور', 'النمور', 'الفهود', 'الذئاب']
  for (const [i, name] of names.entries()) await page.getByPlaceholder('اسم الفريق').nth(i).fill(name)

  const [display] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'انطلاق!' }).click()])
  await display.setViewportSize({ width: 1920, height: 1080 })
  await display.locator('.start').click()
  await expect(page.locator('.scoreboard--6 .team')).toHaveCount(6)
  await expect(display.locator('.d-teams--6 .d-team')).toHaveCount(6)
  await checkScreen(page, 'board-6', info)

  // Team 1 answers right; then it's team 2's turn, and so on round the 6 teams.
  await page.locator('.tile').first().click()
  await page.locator('.answer-btn', { hasText: 'صح' }).click()
  await expect(page.locator('.result--good')).toBeVisible({ timeout: 6000 })
  await expect(page.locator('.team--0 .team__score')).toHaveText('2')
  await expect(display.locator('.d-team--0 .d-team__score')).toHaveText('2')
  await page.getByRole('button', { name: /متابعة/ }).click()
  await expect(page.locator('.stage__hint')).toContainText('الأسود')
  await expect(display.locator('.d-prompt')).toContainText('الأسود')
  await display.screenshot({ path: `screenshots/${info.project.name}/display-6.png` })
  await page.getByRole('button', { name: 'إنهاء المباراة' }).click()
})
