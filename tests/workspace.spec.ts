import { expect, test, type Page } from '@playwright/test'

test.describe('preview pages', () => {
  test('sidebar shows the MVP pages and opens each one', async ({ page }) => {
    await page.goto('/team?preview=1')
    const nav = page.locator('aside')
    for (const name of ['Dashboard', 'Donors', 'Collections', 'Team', 'My Profile'])
      await expect(nav.getByLabel(name, { exact: true })).toBeVisible()
    for (const removed of ['Pending Collections', 'Cash Handovers'])
      await expect(nav.getByLabel(removed, { exact: true })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Staff members' })).toBeVisible()
    await nav.getByLabel('My Profile', { exact: true }).click()
    await expect(page).toHaveURL(/\/profile\?preview=1$/)
    await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible()
  })

  test('team: add staff, edit roles, block self-demotion, no box assignment', async ({ page }) => {
    await page.goto('/team?preview=1')
    await page.getByRole('button', { name: 'Add staff' }).click()
    let dialog = page.getByRole('dialog')
    await dialog.getByLabel('Full name').fill('Naya Collector')
    await dialog.getByLabel('Mobile number').fill('9811122233')
    await dialog.getByRole('button', { name: 'Add staff' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Password needs')
    await dialog.getByRole('button', { name: 'Generate' }).click()
    await dialog.getByRole('button', { name: 'Add staff' }).click()
    await expect(page.getByRole('status').first()).toContainText('Naya Collector added')
    await expect(page.getByRole('rowheader', { name: /Naya Collector/ })).toBeVisible()

    await page.getByRole('button', { name: /^Edit Kaif Chandiwala/ }).click()
    dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('checkbox', { name: /Administrator/ })).toBeDisabled()
    await expect(dialog.getByText('You cannot remove your own Admin role.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('button', { name: 'Deactivate Kaif Chandiwala' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Edit Maulana Tariq' }).click()
    dialog = page.getByRole('dialog')
    await dialog.getByRole('checkbox', { name: /^Head/ }).uncheck()
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    const tariq = page.locator('.gallas-directory tbody tr', {
      has: page.getByRole('rowheader', { name: /Maulana Tariq/ }),
    })
    await expect(tariq).not.toContainText('Head')

    await page.getByRole('button', { name: 'Deactivate Collector A' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click()
    await expect(page.getByRole('status').first()).toContainText('Collector A can no longer sign in')

    await expect(page.getByRole('button', { name: /^Assign boxes/ })).toHaveCount(0)
    await expect(page.getByRole('columnheader', { name: 'Boxes' })).toHaveCount(0)
  })

  test('team: delete only accounts without history', async ({ page }) => {
    await page.goto('/team?preview=1')
    await expect(page.getByRole('button', { name: 'Delete Kaif Chandiwala' })).toHaveCount(0)
    let dialog = page.getByRole('dialog')
    // The sample rows are in the first HTML, so a click can come before the page reacts to it.
    await expect(async () => {
      await page.getByRole('button', { name: 'Delete Collector A' }).click({ timeout: 2000 })
      await expect(dialog).toBeVisible({ timeout: 1000 })
    }).toPass()
    await dialog.getByRole('button', { name: 'Delete permanently' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Deactivate the account instead')
    await dialog.getByRole('button', { name: 'Cancel' }).click()

    await page.getByRole('button', { name: 'Add staff' }).click()
    dialog = page.getByRole('dialog')
    await dialog.getByLabel('Full name').fill('Galat Account')
    await dialog.getByLabel('Mobile number').fill('9811122244')
    await dialog.getByRole('button', { name: 'Generate' }).click()
    await dialog.getByRole('button', { name: 'Add staff' }).click()
    await expect(page.getByRole('rowheader', { name: /Galat Account/ })).toBeVisible()
    await page.getByRole('button', { name: 'Delete Galat Account' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete permanently' }).click()
    await expect(page.getByRole('status').first()).toContainText('Galat Account was deleted')
    await expect(page.getByRole('rowheader', { name: /Galat Account/ })).toHaveCount(0)
  })

  test('profile validates the new password', async ({ page }) => {
    await page.goto('/profile?preview=1')
    await expect(page.getByText('+91 98000 00101')).toBeVisible()
    await page.getByLabel('Current password').fill('OldPassword1')
    await page.getByLabel(/^New password/).fill('short')
    await page.getByRole('button', { name: 'Change password' }).click()
    await expect(page.locator('.feedback')).toContainText('at least 10 characters')
    await page.getByLabel(/^New password/).fill('NewPassword22')
    await page.getByLabel('Confirm new password').fill('NewPassword23')
    await page.getByRole('button', { name: 'Change password' }).click()
    await expect(page.locator('.feedback')).toContainText('do not match')
  })

  test('every dashboard quick action opens its workflow', async ({ page }) => {
    const shortcut = (name: string) =>
      page.locator('.shortcuts').getByRole('button', { name, exact: true })
    await page.goto('/?preview=1')
    for (const name of ['Add Donor', 'Add Galla', 'Record Collection'])
      await expect(shortcut(name)).toBeEnabled()
    await expect(page.locator('.shortcuts button')).toHaveCount(3)
    await expect(page.locator('.shortcuts')).not.toContainText('Coming soon')

    await shortcut('Add Donor').click()
    await expect(page.getByRole('dialog', { name: /Add Donor/ })).toBeVisible()

    await page.goto('/?preview=1')
    await shortcut('Add Galla').click()
    await expect(page.locator('.change-notice')).toContainText('+ Add Galla')
    await expect(page.getByLabel('Search donors')).toBeFocused()
    await expect(page).toHaveURL(/\/donors\?preview=1$/)

    await page.goto('/?preview=1')
    await shortcut('Record Collection').click()
    await expect(page.getByRole('heading', { name: /Count Sadka boxes/i })).toBeVisible()
  })

  test('new pages fit a phone screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    for (const path of ['/team', '/profile']) {
      await page.goto(path + '?preview=1')
      await expect(page.locator('main.work-page')).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    }
  })
})

// RBAC against a local seeded backend. Supply disposable accounts, for example:
// TEST_BASE_URL=http://127.0.0.1:3013 TEST_ADMIN_MOBILE=... TEST_ADMIN_PASSWORD=...
// TEST_COLLECTOR_MOBILE=... TEST_COLLECTOR_PASSWORD=...
const account = (role: string) => ({
  mobile: process.env['TEST_' + role + '_MOBILE'],
  password: process.env['TEST_' + role + '_PASSWORD'],
})
async function signIn(page: Page, role: string) {
  const { mobile, password } = account(role)
  await page.goto('/login')
  await page.getByLabel('Mobile number').fill(mobile!)
  await page.getByLabel('Password', { exact: true }).fill(password!)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByLabel('Account menu')).toBeVisible()
}

test.describe('role-based access on a live backend', () => {
  test.describe.configure({ mode: 'serial' })
  test.beforeEach(({ baseURL }) => {
    test.skip(
      !account('ADMIN').mobile ||
        !account('COLLECTOR').mobile ||
        !baseURL?.startsWith('http://127.0.0.1:'),
      'Requires local seeded Admin and Collector accounts',
    )
  })

  test('collector sees only their own pages', async ({ page }) => {
    await signIn(page, 'COLLECTOR')
    const nav = page.locator('aside')
    await expect(nav.getByLabel('Collections', { exact: true })).toBeVisible()
    await expect(nav.getByLabel('Donors', { exact: true })).toHaveCount(0)
    await expect(nav.getByLabel('Team', { exact: true })).toHaveCount(0)

    await page.goto('/team')
    await expect(page.getByRole('heading', { name: 'No access' })).toBeVisible()
    await page.goto('/donors')
    await expect(page.getByRole('heading', { name: 'No access' })).toBeVisible()

    await page.goto('/profile')
    await expect(page.getByText(/\+91 \d{5} \d{5}/)).toBeVisible()
    await expect(page.locator('.profile-head .pill')).toHaveText(['Collector'])
  })

  test('admin manages the team', async ({ page }) => {
    await signIn(page, 'ADMIN')
    await page.goto('/team')
    await expect(page.getByRole('heading', { name: 'Staff members' })).toBeVisible()
    await expect(page.locator('.gallas-directory tbody tr')).not.toHaveCount(0)
    await page
      .getByRole('button', { name: /^Edit .*/ })
      .first()
      .click()
    await expect(page.getByRole('dialog').getByRole('checkbox', { name: /Administrator/ })).toBeVisible()

    const mobile = '98' + String(Date.now()).slice(-8)
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
    await page.getByRole('button', { name: 'Add staff' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Full name').fill('RBAC Test Head')
    await dialog.getByLabel('Mobile number').fill(mobile)
    await dialog.getByRole('checkbox', { name: /^Collector/ }).uncheck()
    await dialog.getByRole('checkbox', { name: /^Head/ }).check()
    await dialog.getByRole('button', { name: 'Generate' }).click()
    await dialog.getByRole('button', { name: 'Add staff' }).click()
    await expect(page.getByRole('status').first()).toContainText('RBAC Test Head added')
    const added = page.locator('.gallas-directory tbody tr', {
      has: page.getByRole('rowheader', { name: /RBAC Test Head/ }),
    })
    await expect(added).toContainText('Head')
    await page.getByRole('button', { name: 'Deactivate RBAC Test Head' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click()
    await expect(page.getByRole('status').first()).toContainText('can no longer sign in')
  })
})
