import { expect, test } from '@playwright/test'
// Only run with explicitly supplied disposable staff accounts on the local test server.
for (const role of ['ADMIN', 'HEAD', 'COLLECTOR']) {
  const mobile = process.env['TEST_' + role + '_MOBILE']
  const password = process.env['TEST_' + role + '_PASSWORD']
  test('local staff session ' + role, async ({ page, context, baseURL }) => {
    test.skip(
      !mobile || !password || !baseURL?.startsWith('http://127.0.0.1:'),
      'Requires a local seeded account',
    )
    await page.goto('/')
    await expect(page).toHaveURL(/\/login$/)
    await page.getByLabel('Mobile number').fill(mobile!)
    await page.getByLabel('Password', { exact: true }).fill(password!)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByLabel('Account menu')).toBeVisible()
    await expect(page.getByText('Sample data')).toHaveCount(0)
    await expect(page.locator('.warning')).toHaveCount(0)
    await expect(page.getByText('Audit Logs', { exact: true })).toHaveCount(0)
    if (role === 'COLLECTOR') {
      await expect(page.getByText('My visits')).toBeVisible()
      await expect(page.getByText('Active Donors')).toHaveCount(0)
    } else {
      await expect(page.getByText('Monthly Collection Progress')).toBeVisible()
      await expect(page.getByText('Active Donors')).toHaveCount(0)
      await expect(page.getByText('Collector Reconciliation')).toBeVisible()
      await expect(page.locator('.stats button')).toHaveCount(4)
    }
    await expect(page).toHaveURL(baseURL + '/')
    await page.goto('/donors')
    if (role === 'COLLECTOR') {
      await expect(page.getByRole('heading', { name: 'No access' })).toBeVisible()
      await expect(page.locator('.donor-entry')).toHaveCount(0)
    } else {
      await expect(page.getByRole('heading', { name: 'Donor directory' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Add Donor', exact: true })).toBeEnabled()
    }
    await page.goto('/login')
    await expect(page.getByLabel('Account menu')).toBeVisible()
    const cookies = await context.cookies()
    expect(cookies.filter((c) => c.name.startsWith('infaq-') && c.httpOnly).length).toBe(2)
    await context.clearCookies({ name: 'infaq-access' })
    await page.reload()
    await expect(page.getByLabel('Account menu')).toBeVisible()
    await expect(page.getByText('Sample data')).toHaveCount(0)
    await page.getByLabel('Account menu').click()
    await page.getByRole('dialog').getByText('Sign out').click()
    await expect(page.getByLabel('Mobile number')).toBeVisible()
    await expect(page).toHaveURL(/\/login\?reason=signed-out$/)
    await expect(page.getByRole('status')).toContainText('You have signed out.')
    expect((await context.cookies()).some((c) => c.name.startsWith('infaq-'))).toBe(false)
  })
}
