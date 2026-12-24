import { expect, test } from '@playwright/test'

test('monthly box counting, pending tab and no whatsapp buttons in preview mode', async ({
  page,
}) => {
  await page.goto('/collections?preview=1')

  await expect(page.getByRole('heading', { name: /Count Sadka boxes/i })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Notify' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /WhatsApp/i })).toHaveCount(0)

  // Duplicate check: 67/SHOP is already recorded for December 2026 in sample mode
  await page.getByLabel('Box number or donor').fill('67')
  await page.getByRole('listbox', { name: 'Matching Sadka boxes' }).locator('button').first().click()
  await page.getByLabel('Sadka (₹)').fill('250')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(page.getByRole('status').first()).toContainText('already recorded')

  // Pending boxes -> pick box -> Enter Amount -> Save
  await page.getByRole('button', { name: /Pending boxes/i }).click()
  const enterBtn = page.getByRole('button', { name: 'Enter Amount' }).first()
  await expect(enterBtn).toBeVisible()
  await enterBtn.click()
  await page.getByLabel('Sadka (₹)').fill('450')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(page.getByRole('status').first()).toContainText('Saved Box')
  await expect(page.getByRole('status').first()).toContainText('₹450')
  await expect(page.getByRole('button', { name: /WhatsApp/i })).toHaveCount(0)

  // Sidebar Pending Collections navigation
  await page.locator('aside').getByLabel('Pending Collections', { exact: true }).click()
  await expect(page).toHaveURL(/\/collections\?view=pending&preview=1$/)
})
