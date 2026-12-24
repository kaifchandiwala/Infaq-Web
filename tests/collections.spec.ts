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

  // Mark a box closed: it stays in Pending boxes for a revisit, and can be counted later
  await page.getByRole('button', { name: /Pending boxes/i }).click()
  const closeRow = page.locator('.gallas-directory tbody tr').first()
  const closeCode = (await closeRow.locator('th').textContent())!
  await closeRow.getByRole('button', { name: 'Enter Amount' }).click()
  await page.getByRole('button', { name: 'Mark closed' }).click()
  await expect(page.getByRole('status').first()).toContainText('Saved Box ' + closeCode)
  await expect(page.getByRole('status').first()).toContainText('closed, visit again')
  const closedRow = page.locator('.gallas-directory tbody tr', { has: page.getByRole('rowheader', { name: closeCode, exact: true }) })
  await expect(closedRow).toContainText('Closed – revisit')
  await closedRow.getByRole('button', { name: 'Enter Amount' }).click()
  await page.getByRole('button', { name: 'Mark closed' }).click()
  await expect(page.getByRole('status').first()).toContainText('already marked closed')
  await page.getByLabel('Sadka (₹)').fill('120')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(page.getByRole('status').first()).toContainText('₹120')
  await expect(page.getByRole('rowheader', { name: closeCode, exact: true })).toHaveCount(0)

  // Search inside the pending boxes tab
  const pendingRows = page.locator('.gallas-directory tbody tr')
  const before = await pendingRows.count()
  const first = (await pendingRows.first().locator('th').textContent())!
  await page.getByLabel('Search pending boxes').fill(first)
  await expect(pendingRows.first().locator('th')).toHaveText(first)
  expect(await pendingRows.count()).toBeLessThan(before)
  await page.getByLabel('Search pending boxes').fill('no such box')
  await expect(page.getByText('No pending boxes match')).toBeVisible()
  await expect(page.locator('aside').getByLabel('Pending Collections', { exact: true })).toHaveCount(0)
})
