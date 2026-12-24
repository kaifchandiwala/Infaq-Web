import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  workers: 1,
  retries: 0,
  timeout: 60000,
  use: {
    baseURL: process.env.TEST_BASE_URL ?? 'http://127.0.0.1:3010',
    viewport: { width: 1328, height: 754 },
  },
  expect: { timeout: 15000 },
  webServer: process.env.TEST_BASE_URL
    ? undefined
    : {
        command: 'npm run dev -- --port 3010',
        url: 'http://127.0.0.1:3010',
        reuseExistingServer: true,
        env: { INFAQ_PREVIEW: 'true' },
        timeout: 120000,
      },
})
