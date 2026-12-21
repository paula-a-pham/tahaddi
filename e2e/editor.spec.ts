import { expect, test } from '@playwright/test'
import { addTrueFalse, checkScreen, confirmYes, makeReadyMatch } from './helpers.ts'

test('editor: questions of every type, what is missing, moving, saving, and picking from another match', async ({ page }, info) => {
  await page.goto('/')
  await makeReadyMatch(page)

  await page.getByRole('button', { name: /مباراة جديدة/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'المباراة رقم 2' })).toBeVisible()
  await expect(page.locator('#problems')).toContainText('أضف سؤالاً واحداً على الأقل')
  await expect(page.locator('.editor-bar').getByRole('button', { name: 'حفظ المباراة' })).toBeDisabled()

  // Multiple choice: 4 choices, pick the correct one.
  await page.locator('.add-row--main').getByRole('button', { name: 'اختيار من متعدد' }).click()
  const mcq = page.locator('.q-item.is-open')
  await expect(mcq.getByPlaceholder('اكتب السؤال هنا…')).toBeFocused()
  await mcq.getByPlaceholder('اكتب السؤال هنا…').fill('ما عاصمة مصر؟')
  for (const [i, text] of ['القاهرة', 'الإسكندرية', 'أسوان', 'Luxor'].entries()) {
    await mcq.locator('.choice-row').nth(i).locator('input[type="text"]').fill(text)
  }
  await mcq.locator('.choice-radio').first().click()
  await expect(mcq.locator('.choice-row').first()).toHaveClass(/is-correct/)
  await checkScreen(page, 'editor-mcq', info)

  // Complete: needs its answer.
  await page.locator('.add-row--main').getByRole('button', { name: 'أكمل' }).click()
  await page.locator('.q-item.is-open').getByPlaceholder('اكتب السؤال، وضع ____ مكان الفراغ…').fill('عاصمة فرنسا هي ____')
  await expect(page.locator('#problems')).toContainText('سؤال 2: اكتب الإجابة الصحيحة')
  await page.locator('.q-item.is-open').getByPlaceholder('اكتب الإجابة الصحيحة…').fill('باريس')
  await expect(page.locator('#problems')).not.toContainText('سؤال 2')

  // Move the second question up by dragging its handle: with a mouse, or with a finger on touch screens.
  const rows = page.locator('.q-list').first().locator('.q-item')
  await page.locator('.q-item.is-open .q-row').click() // close it first
  if (!info.project.use.hasTouch) {
    await rows.nth(1).locator('.drag-handle').dragTo(rows.nth(0), { targetPosition: { x: 20, y: 5 } })
  } else {
    const from = (await rows.nth(1).locator('.drag-handle').boundingBox())!
    const to = (await rows.nth(0).boundingBox())!
    const cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    const x = from.x + from.width / 2
    await touch('touchStart', x, from.y + from.height / 2)
    for (const y of [from.y, to.y + 20, to.y + 5]) await touch('touchMove', x, y)
    await expect(rows.nth(0)).toHaveClass(/drop-before/)
    await touch('touchEnd', x, to.y + 5)
  }
  await expect(page.locator('.q-list').first().locator('.q-preview')).toHaveText(['عاصمة فرنسا هي ____', 'ما عاصمة مصر؟'])

  // Tie-break questions, then save.
  await page.locator('.backup-toggle').click()
  for (let i = 1; i <= 4; i++) await addTrueFalse(page, 'backup', `احتياطي ${i}`)
  await checkScreen(page, 'editor', info)

  // Pick questions from match 1.
  await page.locator('.add-row--main').getByRole('button', { name: /استيراد من مباراة أخرى/ }).click()
  const picker = page.getByRole('dialog', { name: 'استيراد أسئلة من مباراة أخرى' })
  await picker.getByRole('button', { name: /المباراة رقم 1/ }).click()
  await picker.getByText('الشمس نجم').click()
  await picker.getByText('القمر كوكب').click()
  await checkScreen(page, 'editor-picker', info, { fullPage: false })
  await picker.getByRole('button', { name: 'إضافة (2)' }).click()
  await expect(page.locator('.q-list').first().locator('.q-item')).toHaveCount(4)

  // A question is deleted from its row, without opening it (after asking, since it has text).
  await page.getByRole('button', { name: 'حذف السؤال — سؤال 4' }).click()
  await checkScreen(page, 'confirm-delete-question', info, { fullPage: false })
  await confirmYes(page)
  await expect(page.locator('.q-list').first().locator('.q-item')).toHaveCount(3)
  await page.getByRole('button', { name: 'حذف السؤال — سؤال 3' }).click()
  await confirmYes(page)
  await expect(page.locator('.q-list').first().locator('.q-item')).toHaveCount(2)
  await expect(page.locator('.q-item.is-open')).toHaveCount(0)

  await page.locator('.editor-bar').getByRole('button', { name: 'حفظ المباراة' }).click()
  await expect(page.locator('.match--ready')).toHaveCount(2)
})
