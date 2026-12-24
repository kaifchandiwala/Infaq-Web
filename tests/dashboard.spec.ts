import { expect, test } from '@playwright/test'
test.beforeEach(async ({ page }) => {
  await page.goto('/?preview=1')
  await expect(page.getByText('Sample data')).toBeVisible()
})
test('refresh shows the branded loader until the dashboard response arrives', async ({ page }) => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/*', async (route) => {
    if (route.request().headers()['next-action']) await pending
    await route.continue()
  })
  const request = page.waitForRequest((req) => Boolean(req.headers()['next-action']))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await request
  const loader = page.getByRole('status').filter({ hasText: 'Loading dashboard' })
  try {
    await expect(loader).toContainText('Loading dashboard')
    await expect(loader.locator('.loader-ring')).toHaveCSS('animation-name', 'dashboard-spin')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(loader.locator('.loader-ring')).toHaveCSS('animation-name', 'none')
    await expect(loader).toBeVisible()
  } finally {
    release()
  }
  await expect(page.getByText('Monthly Collection Progress')).toBeVisible()
  await expect(loader).toHaveCount(0)
})
test('filter changes animate every dashboard section and respect reduced motion', async ({ page }) => {
  const check = async (reduced: boolean) => {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' })
    return page.evaluate(
      async (option) => {
        const select = document.querySelector<HTMLSelectElement>('.trends select')!
        select.value = option
        select.dispatchEvent(new Event('change', { bubbles: true }))
        await new Promise(requestAnimationFrame)
        const targets = [
          '.stat-content',
          '.track',
          '.breakdown > div',
          '.plot',
          '.donut',
          '.legend > div',
          '.reconciliation tbody tr',
          '.shortcuts button',
        ]
        return targets.map(
          (selector) =>
            Array.from(document.querySelectorAll(selector)).filter((el) =>
              el.getAnimations().some((animation) => animation.playState === 'running'),
            ).length,
        )
      },
      reduced ? '6' : '12',
    )
  }
  await page.evaluate(async () => {
    const animations = document.querySelector('main')!.getAnimations({ subtree: true })
    await Promise.all(animations.map((a) => a.finished))
  })
  expect(await check(false)).toEqual([4, 1, 3, 1, 1, 3, 4, 3])
  expect(await check(true)).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
  await expect(page.locator('.plot li')).toHaveCount(6)
})
test('phone reveals lower cards on first scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  const button = page.locator('.shortcuts button').first()
  await expect(button).toBeAttached()
  await expect.poll(() => button.evaluate((el) => el.getAnimations()[0]?.playState)).toBe('paused')
  await button.scrollIntoViewIfNeeded()
  await expect.poll(() => button.evaluate((el) => el.getAnimations().length)).toBe(0)
  await expect(button).toHaveCSS('opacity', '1')
})
test('trend presets switch in place without another dashboard request', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.headers()['next-action']) requests.push(r.url())
  })
  const chart = page.locator('.plot')
  const first = await chart.elementHandle()
  for (const [option, count] of [
    ['12', 12],
    ['6', 6],
    ['year', 12],
  ] as const) {
    await page.getByLabel('Trend period').selectOption(option)
    await expect(chart.locator('li')).toHaveCount(count)
    await expect(page.locator('.dashboard-loader')).toHaveCount(0)
    expect(await first?.evaluate((el) => el.isConnected)).toBe(true)
  }
  expect(requests).toHaveLength(0)
})
test('slow custom ranges and month switches keep the dashboard mounted', async ({ page }) => {
  for (const step of ['custom', 'month']) {
    let release!: () => void
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/*', async (route) => {
      if (route.request().headers()['next-action']) await pending
      await route.continue()
    })
    try {
      if (step === 'custom') {
        await page.getByLabel('Trend period').selectOption('custom')
        await page.getByLabel('From', { exact: true }).fill('2025-12')
        await page.getByLabel('To', { exact: true }).fill('2026-02')
        await page.getByText('Apply range').click()
        await expect(page.locator('.trends')).toHaveAttribute('aria-busy', 'true')
        await expect(page.locator('.plot li')).toHaveCount(6)
      } else {
        await page.getByRole('button', { name: 'December 2026' }).click()
        await page.getByRole('button', { name: 'Nov', exact: true }).click()
        await expect(page.locator('main')).toHaveAttribute('aria-busy', 'true')
        await expect(page.locator('.month')).toHaveText('December 2026')
      }
      await expect(page.locator('.dashboard-loader')).toHaveCount(0)
      await expect(page.locator('.stats strong').first()).toHaveText('₹1,48,500')
      await expect(page.locator('.reconciliation')).toBeVisible()
    } finally {
      release()
    }
    if (step === 'custom') {
      await expect(page.locator('.plot li')).toHaveCount(3)
      await expect(page.locator('.stat-content small').first()).toContainText('12.5% vs Nov')
    } else {
      await expect(page.locator('.month')).toHaveText('November 2026')
      await expect(page.locator('.stats strong').first()).toHaveText('₹1,32,000')
      // Current Month Cash stays on the running month whatever month is selected.
      await expect(page.locator('.stats strong').nth(3)).toHaveText('₹1,48,500')
    }
    await page.unrouteAll()
  }
})
test('four KPIs, collector balances, sidebar counts and four shortcuts', async ({ page }) => {
  await expect(page.locator('.stat-content > span')).toHaveText([
    'Total Collection',
    'Active Gallas',
    'Pending Gallas',
    'Current Month Cash',
  ])
  await expect(
    page.getByText(
      /^(Active Donors|Requires Attention|Recent Activities|Collector Performance|Unassigned Gallas)$/,
    ),
  ).toHaveCount(0)
  await expect(page.locator('.reconciliation thead th')).toHaveText([
    'Collector',
    'Collected',
    'Cash Received',
    'Outstanding',
  ])
  await expect(page.locator('.reconciliation tbody tr')).toHaveCount(4)
  await expect(page.locator('.shortcuts button')).toHaveText([
    'Add Donor',
    'Add Galla',
    'Record Collection',
  ])
  await expect(page.getByLabel('Collections', { exact: true }).locator('b')).toHaveText('80')
  await expect(page.getByLabel('Cash Handovers', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Complaints & Issues', { exact: true })).toHaveCount(0)
  const amounts = await page
    .locator('.reconciliation tbody tr')
    .evaluateAll((rows) =>
      rows.map((row) =>
        Array.from(row.querySelectorAll('td'), (cell) =>
          Number(cell.textContent?.replace(/[^0-9]/g, '')),
        ),
      ),
    )
  expect([0, 1, 2].map((i) => amounts.reduce((sum, row) => sum + row[i], 0))).toEqual([
    148500, 120000, 28500,
  ])
})
test('period, totals, reconciliation and empty states', async ({ page }) => {
  await expect(page.locator('.stats strong').first()).toHaveText('₹1,48,500')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '80')
  await expect(page.locator('.breakdown span')).toHaveText(['collected', 'empty', 'pending'])
  await expect(page.locator('.breakdown b')).toHaveText(['360', '40', '80'])
  await expect(page.locator('.legend strong')).toHaveText(['₹65,000', '₹45,000', '₹38,500'])
  await page.getByRole('button', { name: 'December 2026' }).click()
  await page.getByRole('button', { name: 'Nov', exact: true }).click()
  await expect(page.getByText('₹1,32,000', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'November 2026' }).click()
  await page.getByRole('button', { name: 'Previous year' }).click()
  await page.getByRole('button', { name: 'Jan', exact: true }).click()
  await expect(page.getByText('No collections in this period.')).toBeVisible()
  await expect(page.locator('.breakdown b')).toHaveText(['0', '0', '500'])
})
test('filters, search, details, theme and navigation', async ({ page }) => {
  await page.getByLabel('Trend period').selectOption('12')
  await expect(page.locator('.plot li')).toHaveCount(12)
  await page.getByLabel('Trend period').selectOption('custom')
  await page.getByLabel('From', { exact: true }).fill('2026-09')
  await page.getByText('Apply range').click()
  await expect(page.locator('.plot li')).toHaveCount(4)
  await expect(page.getByLabel('Edit custom range')).toHaveText('2026-09 to 2026-12')
  await page.getByLabel('Search dashboard').click()
  await page.getByRole('searchbox').fill('Zakat')
  await page.getByRole('button', { name: /Zakat/ }).click()
  await expect(page.getByRole('dialog')).toContainText('₹65,000')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Collector A/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Awaiting verification')
  await expect(page.getByRole('dialog')).toContainText('₹10,000')
  await page.keyboard.press('Escape')
  await page.getByLabel('Operational alerts').click()
  await expect(page.getByRole('dialog')).toContainText('Outstanding Cash')
  await page.keyboard.press('Escape')
  await page.getByLabel('Dark mode').click()
  await expect(page.locator('.workspace')).toHaveAttribute('data-theme', 'dark')
  await page.getByLabel('Collapse sidebar').click()
  await expect(page.getByLabel('Expand sidebar')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add Donor' })).toBeEnabled()
})
test('desktop view uses the available screen height when resizing and rotating', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1058, 864],
    [1144, 864],
    [1024, 1366],
    [1366, 768],
    [980, 1940],
  ]) {
    await page.setViewportSize({ width, height })
    const gap = await page
      .locator('.shortcuts')
      .evaluate((el) => window.innerHeight - el.getBoundingClientRect().bottom)
    expect(gap, 'Quick Actions must fit at ' + width).toBeGreaterThanOrEqual(8)
    expect(gap, 'Excess bottom space at ' + width).toBeLessThanOrEqual(22)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await page.setViewportSize({ width: 1058, height: 540 })
  await page.locator('.shortcuts').scrollIntoViewIfNeeded()
  await expect(page.locator('.shortcuts')).toBeInViewport({ ratio: 1 })
})
test('collapsed navigation stays inside the rail in dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 1905, height: 952 })
  await page.getByLabel('Dark mode').click()
  await page.getByRole('button', { name: 'December 2026' }).click()
  await page.getByRole('button', { name: 'Nov', exact: true }).click()
  await page.getByLabel('Collapse sidebar').click()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('aside .brand strong, aside nav h2, aside .nav-item span')).toHaveCount(0)
  await expect(page.locator('aside')).toHaveCSS('width', '68px')
  expect(
    await page
      .locator('aside, aside nav, aside .brand')
      .evaluateAll((elements) =>
        elements.every((element) => element.scrollWidth <= element.clientWidth),
      ),
  ).toBe(true)
  await expect(page.locator('.shortcuts')).toBeInViewport({ ratio: 1 })
  await page.getByLabel('Expand sidebar').click()
  await expect(page.locator('aside .brand strong')).toBeVisible()
  await expect(page.locator('aside nav').getByText('Donors', { exact: true })).toBeVisible()
})
test.describe('touch navigation', () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const width of [390, 820]) {
    test('open and close the drawer at ' + width, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.getByLabel('Open navigation').tap()
      const drawer = page.getByRole('dialog')
      await expect(drawer.getByText('Donors', { exact: true })).toBeVisible()
      await drawer.getByRole('button', { name: 'Close navigation' }).tap()
      await expect(drawer).toHaveCount(0)
      await page.getByRole('button', { name: 'December 2026' }).tap()
      await page.getByRole('button', { name: 'Nov', exact: true }).tap()
      await expect(page.getByRole('button', { name: 'November 2026' })).toBeVisible()
    })
  }
})
for (const width of [320, 390, 820, 1024, 1280, 1440])
  test('responsive layout at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await expect(page.getByText('Monthly Collection Progress')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    if (width < 1100) {
      await page.getByLabel('Open navigation').click()
      const donors = page.getByRole('dialog').getByLabel('Donors', { exact: true })
      await expect(donors).toBeEnabled()
      await expect(donors).not.toHaveAttribute('aria-disabled', 'true')
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  })
