import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { addTrueFalse, makeMatch, startMatch } from './helpers.ts'

/*
 * A screenshot of every screen, in both themes, at every size: screenshots/<size>/tour/<theme>-<nn>-<name>.png.
 * They are for looking at (things the automatic checks can't see); the test also fails on sideways scrolling.
 */

const STILL = '*, *::before, *::after { animation: none !important; transition: none !important; } .snow, .fx-canvas, .fx-flash, .toast { display: none !important; }'

for (const theme of ['classic', 'christmas'] as const) {
  test(`tour: every screen, ${theme} theme`, async ({ page, isMobile }, info) => {
    test.setTimeout(180_000)
    let n = 0
    const shot = async (p: Page, name: string, i: TestInfo = info) => {
      const still = await p.addStyleTag({ content: STILL })
      if (p === page) await p.evaluate(() => window.scrollTo(0, 0)) // a full-page shot of a scrolled page shows the sticky bars mid-page
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(0)
      n++
      await p.screenshot({ path: `screenshots/${i.project.name}/tour/${theme}-${String(n).padStart(2, '0')}-${name}.png`, fullPage: p === page })
      await still.evaluate((el) => (el as Element).remove()) // the effects come back for the rest of the test
    }

    await page.goto('/')
    if (theme === 'christmas') {
      await page.getByRole('button', { name: 'الإعدادات' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'عيد الميلاد' }).click()
      await page.getByRole('dialog').getByLabel('اسم التطبيق').fill('دوري الأبطال')
      await page.getByRole('dialog').getByLabel('اسم المسابقة').fill('مسابقة عيد الميلاد 2026')
      await shot(page, 'settings')
      await page.getByRole('dialog').getByRole('button', { name: 'تم' }).last().click()
    }

    // Editor: an open multiple choice question, a long English one, and what's missing.
    await page.getByRole('button', { name: /مباراة جديدة/ }).click()
    await addTrueFalse(page, 'main', 'The Nile is the longest river in Africa — صح أم خطأ؟')
    await page.locator('.add-row--main').getByRole('button', { name: 'اختيار من متعدد' }).click()
    const open = page.locator('.q-item.is-open')
    await open.getByPlaceholder('اكتب السؤال هنا…').fill('ما هي أطول سلسلة جبال في العالم من بين الخيارات التالية؟')
    for (const [i, text] of ['جبال الأنديز', 'جبال الهيمالايا', 'Rocky Mountains', 'جبال الألب'].entries()) {
      await open.locator('.choice-row').nth(i).locator('input[type="text"]').fill(text)
    }
    await open.locator('.choice-radio').first().click()
    await shot(page, 'editor')
    await page.getByRole('button', { name: /رجوع/ }).click()

    // A ready 2-team match: setup, board, question with a help, reveal, result, tie, tie-break, finished.
    await makeMatch(page)
    // All 4 helps, to see them on the big team cards.
    await page.getByRole('button', { name: 'تعديل' }).last().click()
    await page.getByRole('group', { name: 'وسائل المساعدة' }).getByRole('button', { name: 'تلميح' }).click()
    await page.getByRole('group', { name: 'وسائل المساعدة' }).getByRole('button', { name: 'وقت إضافي' }).click()
    await page.locator('.editor-foot').getByRole('button', { name: 'حفظ المباراة' }).click()
    await shot(page, 'home')
    if (isMobile) return // phones and tablets don't play matches (small-screen.spec.ts has their screens)
    await page.getByRole('button', { name: 'ابدأ المباراة' }).click()
    await page.getByPlaceholder('اسم الفريق').first().fill('فريق النسور الذهبية')
    await page.getByPlaceholder('اسم الفريق').nth(1).fill('Lions')
    await shot(page, 'setup')
    const popup = page.waitForEvent('popup')
    await page.getByRole('button', { name: 'انطلاق!' }).click()
    const display = await popup
    await display.setViewportSize({ width: 1280, height: 720 })
    await display.locator('.start').click()
    const both = async (name: string) => {
      await shot(page, name)
      await shot(display, `display-${name}`)
    }

    await both('board')
    await page.locator('.tile').first().click()
    await page.getByRole('button', { name: /تشغيل الوقت/ }).click()
    await page.getByRole('button', { name: /البحث/ }).click()
    await both('question')
    await page.locator('.answer-btn', { hasText: 'صح' }).click()
    await both('reveal')
    await expect(page.locator('.result--good')).toBeVisible({ timeout: 6000 })
    await both('result')
    await page.getByRole('button', { name: /متابعة/ }).click()
    await page.locator('.tile').nth(1).click()
    await page.locator('.answer-btn', { hasText: 'صح' }).click()
    await expect(page.locator('.result--good')).toBeVisible({ timeout: 6000 })
    await page.locator('.team--1').getByRole('button', { name: /−1/ }).click() // 1 point with a help vs 2: make it a tie
    await page.getByRole('button', { name: /متابعة/ }).click()
    await expect(page.locator('.result__title--gold')).toHaveText('تعادل!')
    await both('tie')
    await page.getByRole('button', { name: 'بدء كسر التعادل' }).click()
    await both('tiebreak')
    await page.locator('.tile').first().click()
    await page.locator('.answer-btn', { hasText: 'خطأ' }).click()
    await expect(page.locator('.result--bad')).toBeVisible({ timeout: 6000 })
    await both('wrong')
    page.on('dialog', (d) => d.accept())
    await page.locator('.team--0').getByRole('button', { name: /\+1/ }).click()
    await page.getByRole('button', { name: 'إنهاء المباراة' }).click()
    await both('finished')
    await page.getByRole('button', { name: 'إغلاق والعودة للمباريات' }).click()
    await shot(display, 'display-idle')

    // History.
    await page.getByRole('button', { name: /عرض السجل/ }).click()
    await page.locator('.h-team--0 .h-team__head').click()
    await shot(page, 'history')

    // A 4-team match with all 4 helps and long names.
    await page.getByRole('button', { name: /رجوع/ }).click()
    await page.getByRole('button', { name: /مباراة جديدة/ }).click()
    await page.getByRole('group', { name: 'عدد الفرق' }).getByRole('button', { name: '4', exact: true }).click()
    const helps = page.getByRole('group', { name: 'وسائل المساعدة' })
    await helps.getByRole('button', { name: 'تلميح' }).click()
    await helps.getByRole('button', { name: 'وقت إضافي' }).click()
    for (let i = 1; i <= 4; i++) await addTrueFalse(page, 'main', `سؤال ${i}`)
    await page.locator('.backup-toggle').click()
    for (let i = 1; i <= 8; i++) await addTrueFalse(page, 'backup', `احتياطي ${i}`)
    await shot(page, 'editor-4')
    await page.locator('.editor-foot').getByRole('button', { name: 'حفظ المباراة' }).click()
    await startMatch(page, ['الفريق الأحمر صاحب الاسم الطويل جداً', 'الأزرق', 'Green Team', 'البنفسجي'])
    await both('board-4')
    await page.locator('.tile').first().click()
    await page.getByRole('button', { name: /وقت إضافي/ }).click()
    await both('question-4')
  })
}
